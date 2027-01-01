"""When the scheduled tasks of Automations have something to do (FLOW-F16, FLOW-F22, FLOW-F23, FLOW-F30).

Each task names, as its ``pending``, a read of this app that says the first time it has work: the next time an
automation on a schedule or a date starts (``flow.schedule.next_fire``), a wait or a call's lease runs out
(``flow.run.next_resume``), a question's deadline passes (``flow.question.next_expiry``), or the history's prune finds
a finished run past its 90 days or a failure past the 7 days it keeps what its steps read (``flow.run.next_prune``);
none when there is nothing. They read the same rows their task takes, so the worker never enters the business for them
while nothing waits, and comes at the minute (the prune, the hour) something does.
"""

import datetime as dt

import pytest
from django.db.backends.base.base import BaseDatabaseWrapper
from django.utils import timezone
from live.context import system_context
from live.models import OutboxEvent

from apps.flow import events
from apps.flow.models import Flow, FlowRun
from apps.flow.queries import scheduled_pending
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import HUB_DB, NOON, A, make_flow, make_run, run

NEXT_FIRE = "flow.schedule.next_fire"
NEXT_RESUME = "flow.run.next_resume"
NEXT_EXPIRY = "flow.question.next_expiry"
NEXT_PRUNE = "flow.run.next_prune"
FLOW = frozenset({"flow"})
PRUNE_CRON = "17 * * * *"
#: Noon as the database hands it back: the history's days are counted in real time, never on the wall clock.
UTC_NOON = NOON.astimezone(dt.UTC)
DAY = dt.timedelta(days=1)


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


def test_every_task_says_when_it_has_work_and_the_prune_still_runs_at_most_once_an_hour():
    declared = {task.name: task for task in scheduler.tasks() if task.app_label == "flow"}

    assert {name: (task.cron, task.pending) for name, task in declared.items()} == {
        "fire_due": ("* * * * *", NEXT_FIRE),
        "resume_due": ("* * * * *", NEXT_RESUME),
        "expire_questions": ("* * * * *", NEXT_EXPIRY),
        "prune": (PRUNE_CRON, NEXT_PRUNE),
    }


@HUB_DB
@pytest.mark.parametrize("name", [NEXT_FIRE, NEXT_RESUME, NEXT_EXPIRY, NEXT_PRUNE])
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
def test_only_a_step_for_the_agent_nobody_has_begun_waits_for_it():
    flow = make_flow()

    def in_minutes(minutes: int) -> dt.datetime:
        return timezone.now() + dt.timedelta(minutes=minutes)

    asks = {"steps": [{"id": "one", "kind": "assistant"}, {"id": "two", "kind": "http"}]}
    assert scheduled_pending.agent_waiting_since() is None
    make_run(flow, status=FlowRun.Status.CALLING, resume_at=in_minutes(-9), definition=asks, step_index=1)
    make_run(flow, status=FlowRun.Status.CALLING, resume_at=in_minutes(9), definition=asks, step_index=0)
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=in_minutes(-9), definition=asks, step_index=0)
    assert scheduled_pending.agent_waiting_since() is None

    waits = make_run(flow, status=FlowRun.Status.CALLING, resume_at=in_minutes(-3), definition=asks, step_index=0)

    assert scheduled_pending.agent_waiting_since() == waits.resume_at


@HUB_DB
def test_the_first_question_whose_deadline_passes():
    flow = make_flow()
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=later(90))
    make_run(flow, status=FlowRun.Status.ASKING, resume_at=later(60))
    make_run(flow, status=FlowRun.Status.WAITING, resume_at=later(5))

    assert first(NEXT_EXPIRY) == later(60)


@HUB_DB
def test_the_prune_says_when_the_oldest_finished_run_leaves_the_history():
    flow = make_flow()
    make_run(flow, status=FlowRun.Status.SUCCEEDED, started_at=UTC_NOON - 31 * DAY, finished_at=UTC_NOON - 30 * DAY)
    make_run(flow, status=FlowRun.Status.STOPPED, started_at=UTC_NOON - 20 * DAY, finished_at=UTC_NOON - 20 * DAY)
    make_run(flow, status=FlowRun.Status.CANCELLED, started_at=UTC_NOON - 40 * DAY)  # ended when it started
    make_run(flow, status=FlowRun.Status.WAITING, started_at=UTC_NOON - 99 * DAY, resume_at=UTC_NOON + DAY)
    make_run(flow, status=FlowRun.Status.RUNNING, started_at=UTC_NOON - 99 * DAY)

    assert first(NEXT_PRUNE) == UTC_NOON - 40 * DAY + 90 * DAY


@HUB_DB
def test_the_prune_says_when_a_failure_forgets_what_its_steps_read_before_its_90_days():
    flow = make_flow()
    make_run(flow, status=FlowRun.Status.SUCCEEDED, started_at=UTC_NOON - 10 * DAY, finished_at=UTC_NOON - 10 * DAY)
    failed = make_run(
        flow, status=FlowRun.Status.FAILED, started_at=UTC_NOON - 2 * DAY, finished_at=UTC_NOON - 2 * DAY,
        outputs={"s1": {"id": "1"}},
    )
    make_run(flow, status=FlowRun.Status.FAILED, finished_at=UTC_NOON - DAY, outputs={})  # read nothing to forget

    assert first(NEXT_PRUNE) == UTC_NOON - 2 * DAY + 7 * DAY

    FlowRun.objects.filter(pk=failed.pk).update(outputs={})
    assert first(NEXT_PRUNE) == UTC_NOON - 10 * DAY + 90 * DAY


@HUB_DB
def test_once_the_history_holds_no_finished_run_the_prune_says_no_time_again():
    flow = make_flow()
    make_run(flow, status=FlowRun.Status.SUCCEEDED, started_at=UTC_NOON - 95 * DAY, finished_at=UTC_NOON - 95 * DAY)
    assert first(NEXT_PRUNE) == UTC_NOON - 5 * DAY  # already overdue: it runs at its next hour

    FlowRun.objects.all().delete()
    assert first(NEXT_PRUNE) is None


@HUB_DB
def test_automations_on_with_nothing_scheduled_waiting_nor_finished_leave_every_task_without_a_time():
    scheduler.sync(NOON)

    scheduler.refresh(NOON, scope=A, active=FLOW)

    assert times() == {"fire_due": None, "resume_due": None, "expire_questions": None, "prune": None}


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


@HUB_DB
@pytest.mark.usefixtures("worker_connections")
def test_a_run_that_ends_brings_the_prune_at_the_hour_its_90_days_end_and_pruning_it_leaves_none(clock):
    clock(UTC_NOON)
    scheduler.sync(UTC_NOON)
    flow = make_flow("By hand", trigger_kind=Flow.Trigger.MANUAL)
    run("flow.flow.run", {"id": str(flow.id)})
    # Its end is recorded as an event: its notice brings the visit that works the time out again.
    assert OutboxEvent.objects.filter(name=events.RUN_FINISHED).count() == 1

    scheduler.refresh(UTC_NOON, scope=A, active=FLOW)
    due = scheduler.next_after(PRUNE_CRON, UTC_NOON + 90 * DAY)
    assert times()["prune"] == due

    clock(due)
    assert scheduler.run_due(due, scope=A, active=FLOW) == ["flow.prune"]

    assert not FlowRun.objects.filter(flow=flow).exists()
    assert times()["prune"] is None
