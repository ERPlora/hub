"""When the scheduled tasks of Automations have something to do (FLOW-F22, FLOW-F23, FLOW-F30).

Each task of every minute names, as its ``pending``, a read of this app that says the first time it has work: the next
time an automation on a schedule or a date starts (``flow.schedule.next_fire``), a wait or a call's lease runs out
(``flow.run.next_resume``), or a question's deadline passes (``flow.question.next_expiry``); none when there is
nothing. They read the same rows their task takes, so the worker never enters the business for them while nothing
waits, and comes at the minute something does. The history's prune keeps to its hour.
"""

import datetime as dt

import pytest
from django.db.backends.base.base import BaseDatabaseWrapper
from live.context import system_context

from apps.flow.models import Flow, FlowRun
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import HUB_DB, NOON, A, make_flow, make_run, run

NEXT_FIRE = "flow.schedule.next_fire"
NEXT_RESUME = "flow.run.next_resume"
NEXT_EXPIRY = "flow.question.next_expiry"
FLOW = frozenset({"flow"})


def first(name: str) -> dt.datetime | None:
    return run(name, ctx=system_context(A)).at


def later(minutes: int) -> dt.datetime:
    return NOON + dt.timedelta(minutes=minutes)


def times() -> dict[str, dt.datetime | None]:
    return dict(TaskSchedule.objects.filter(app_label="flow").values_list("name", "next_run"))


@pytest.fixture
def worker_connections(monkeypatch):
    """``run_due`` releases the connections after every task; inside a test's transaction that would close it."""
    monkeypatch.setattr(BaseDatabaseWrapper, "close_if_unusable_or_obsolete", lambda self: None)


def test_the_tasks_of_every_minute_say_when_they_have_work_and_the_prune_keeps_to_its_hour():
    declared = {task.name: task for task in scheduler.tasks() if task.app_label == "flow"}

    assert {name: (task.cron, task.pending) for name, task in declared.items()} == {
        "fire_due": ("* * * * *", NEXT_FIRE),
        "resume_due": ("* * * * *", NEXT_RESUME),
        "expire_questions": ("* * * * *", NEXT_EXPIRY),
        "prune": ("17 * * * *", None),
    }


@HUB_DB
@pytest.mark.parametrize("name", [NEXT_FIRE, NEXT_RESUME, NEXT_EXPIRY])
def test_with_nothing_waiting_each_says_no_time(name):
    assert first(name) is None


@HUB_DB
def test_the_first_automation_a_schedule_or_a_date_starts_and_only_one_that_is_on_and_kept():
    make_flow("Daily", trigger_kind=Flow.Trigger.SCHEDULE, trigger_event="", next_fire_at=later(30))
    make_flow("Once", trigger_kind=Flow.Trigger.AT, trigger_event="", next_fire_at=later(20))
    make_flow("Paused", trigger_kind=Flow.Trigger.AT, trigger_event="", next_fire_at=later(1), enabled=False)
    make_flow(
        "Deleted", trigger_kind=Flow.Trigger.SCHEDULE, trigger_event="", next_fire_at=later(2), deleted_at=NOON
    )
    make_flow("On an event", next_fire_at=later(3))  # what an event starts is never fired by its time

    assert first(NEXT_FIRE) == later(20)


@HUB_DB
def test_the_first_run_whose_wait_or_whose_call_s_lease_runs_out():
    flow = make_flow()
    waiting = make_run(flow, status=FlowRun.Status.WAITING, resume_at=later(25))
    make_run(flow, status=FlowRun.Status.CALLING, resume_at=later(40))
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=later(5))
    make_run(flow, status=FlowRun.Status.SUCCEEDED, resume_at=later(1))

    assert first(NEXT_RESUME) == later(25)
    waiting.delete()
    assert first(NEXT_RESUME) == later(40)


@HUB_DB
def test_the_first_question_whose_deadline_passes():
    flow = make_flow()
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=later(90))
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=later(60))
    make_run(flow, status=FlowRun.Status.WAITING, resume_at=later(5))

    assert first(NEXT_EXPIRY) == later(60)


@HUB_DB
def test_automations_on_with_nothing_scheduled_nor_waiting_leave_their_minute_tasks_without_a_time():
    scheduler.sync(NOON)

    scheduler.refresh(NOON, scope=A, active=FLOW)

    assert times() == {
        "fire_due": None,
        "resume_due": None,
        "expire_questions": None,
        "prune": scheduler.next_after("17 * * * *", NOON),
    }


@HUB_DB
@pytest.mark.usefixtures("worker_connections")
def test_an_automation_with_a_date_brings_its_task_to_that_minute_and_firing_it_leaves_none(clock):
    clock(NOON)
    scheduler.sync(NOON)
    flow = make_flow("Once", trigger_kind=Flow.Trigger.AT, trigger_event="", next_fire_at=later(3) + dt.timedelta(seconds=30))

    scheduler.refresh(NOON, scope=A, active=FLOW)
    assert times()["fire_due"] == later(4)

    clock(later(4))
    assert scheduler.run_due(later(4), scope=A, active=FLOW) == ["flow.fire_due"]

    assert FlowRun.objects.filter(flow=flow).count() == 1
    assert times()["fire_due"] is None
