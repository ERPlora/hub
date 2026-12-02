"""Scheduled tasks that run on demand (``base.scheduler``): a task may declare ``pending``, a query of its own app,
without input, that says from when the app has something for it to do (``{"at": …}``), or ``None`` when nothing.

Such a task keeps no time while it has nothing to do, so the worker never enters a business for it. Otherwise it runs
at the first time of its cron at or after then, never one already gone: its cron stays the fastest it runs, so work
that is overdue, a task that fails or a read that fails runs once a cron time and never in a loop. The time is worked
out again at the end of each run, in its transaction, and at the end of each visit (``scheduler.refresh``). A task
without ``pending`` keeps to its cron as before. ``check_scheduled_tasks`` (``base.E022``) refuses a ``pending`` the
scheduler could not ask.
"""

import datetime as dt
import logging
import types

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live import operations
from live.operations import Operation, atomic
from ninja import Schema

from base import scheduler
from base.models.scheduler import TaskSchedule
from base.scheduler import ScheduledTask
from base.tenancy.context import current_alias
from base.tenancy.tests.business import HUB_DB, HUB_DB_COMMITTED, A, in_business_a
from base.tenancy.tests.concurrency import in_a_thread, plan_with_room

#: Business A, whose own database keeps its schedule, entered for every test with it; room for two workers at once.
__all__ = ["in_business_a", "plan_with_room"]

WHEN = "test.work.when"
TICK = "test.task.tick"
ONE_MICROSECOND = dt.timedelta(microseconds=1)
#: The most a test waits for another worker's thread.
THREAD_WAIT_SECONDS = 10


def at(hour: int, minute: int, second: int = 0, microsecond: int = 0) -> dt.datetime:
    return dt.datetime(2026, 10, 15, hour, minute, second, microsecond, tzinfo=dt.UTC)


class NoIn(Schema):
    pass


class NeedsIn(Schema):
    id: int


class Done(Schema):
    ok: bool = True


class When(Schema):
    at: dt.datetime | None = None


class Count(Schema):
    count: int = 0


def register(monkeypatch, name: str, fn, *, kind: str = "query", takes=NoIn, output=When) -> None:
    """An operation registered under ``name`` for the test only (``fn(ctx, data)``)."""
    op = Operation(
        name=name, kind=kind, permission=None, input=takes, output=output, expose_api=False, ai=None, fn=fn
    )
    monkeypatch.setitem(operations.registry, name, op)


def on_demand(cron: str = "* * * * *") -> ScheduledTask:
    return ScheduledTask(
        app_label="test", name="tick", operation=TICK, cron=cron, catch_up="collapse", pending=WHEN
    )


def on_its_cron(cron: str = "* * * * *") -> ScheduledTask:
    return ScheduledTask(app_label="test", name="tick", operation=TICK, cron=cron, catch_up="collapse")


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="test", name="tick").next_run


@pytest.fixture(autouse=True)
def released(monkeypatch) -> None:
    """``run_due`` releases the connections after every task; inside a test's transaction that would close it."""
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)


@pytest.fixture
def work(monkeypatch) -> dict:
    """``work["at"]``: from when the app has something for ``test.tick`` to do, as its read ``test.work.when`` says;
    ``work["ran"]``: how many times the task ran; ``work["leaves"]``: what a run leaves to do (``"same"``: what was)."""
    state = {"at": None, "ran": 0, "leaves": "same"}

    def tick(ctx, data):
        state["ran"] += 1
        if state["leaves"] != "same":
            state["at"] = state["leaves"]
        return Done()

    register(monkeypatch, WHEN, lambda ctx, data: {"at": state["at"]})
    register(monkeypatch, TICK, tick, kind="command", output=Done)
    return state


# ── When it runs ───────────────────────────────────────────────────────────────────────────────


@HUB_DB
def test_with_nothing_to_do_it_keeps_no_time_and_never_runs(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)

    scheduler.refresh(at(9, 59, 40), scope=A, declared=declared)

    assert next_run() is None
    assert scheduler.run_due(at(10, 5), scope=A, declared=declared) == []
    assert work["ran"] == 0


@HUB_DB
@pytest.mark.parametrize(
    ("cron", "pending", "expected"),
    [
        ("*/5 * * * *", at(10, 7, 30), at(10, 10)),
        ("*/5 * * * *", at(10, 10), at(10, 10)),
        ("* * * * *", at(10, 3, 0, 1), at(10, 4)),
    ],
    ids=["between-two-times", "on-a-time", "a-microsecond-past-a-time"],
)
def test_with_something_to_do_later_it_runs_at_the_first_time_of_its_cron_from_then(work, cron, pending, expected):
    declared = [on_demand(cron)]
    scheduler.sync(at(10, 0), declared=declared)
    work["at"] = pending

    scheduler.refresh(at(10, 0, 30), scope=A, declared=declared)

    assert next_run() == expected
    assert scheduler.run_due(expected - ONE_MICROSECOND, scope=A, declared=declared) == []
    assert scheduler.run_due(expected, scope=A, declared=declared) == ["test.tick"]
    assert work["ran"] == 1


@HUB_DB
def test_work_already_due_runs_once_at_the_next_time_of_its_cron_and_never_in_a_loop(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 0), declared=declared)
    work["at"] = at(9, 30)  # overdue, and the run leaves it so (as a sweep that finds the rows locked)

    scheduler.refresh(at(10, 0, 20), scope=A, declared=declared)
    assert next_run() == at(10, 1)

    assert scheduler.run_due(at(10, 1), scope=A, declared=declared) == ["test.tick"]
    assert scheduler.run_due(at(10, 1, 30), scope=A, declared=declared) == []
    assert (work["ran"], next_run()) == (1, at(10, 2))


@HUB_DB
def test_a_run_that_leaves_nothing_to_do_leaves_no_time_in_its_own_transaction(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)
    work["at"], work["leaves"] = at(9, 59), None

    assert scheduler.run_due(at(10, 0), scope=A, declared=declared) == ["test.tick"]

    row = TaskSchedule.objects.get(app_label="test", name="tick")
    assert (row.next_run, row.last_run) == (None, at(10, 0))


@HUB_DB
def test_a_run_that_leaves_work_for_later_moves_to_that_time(work):
    declared = [on_demand("*/5 * * * *")]
    scheduler.sync(at(9, 59, 30), declared=declared)
    work["at"], work["leaves"] = at(9, 59), at(10, 21)

    scheduler.run_due(at(10, 0), scope=A, declared=declared)

    assert next_run() == at(10, 25)


@HUB_DB
def test_a_task_that_raises_runs_again_at_the_next_time_of_its_cron(work, monkeypatch, caplog):
    def broken(ctx, data):
        raise RuntimeError("broken task")

    register(monkeypatch, TICK, broken, kind="command", output=Done)
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)
    work["at"] = at(9, 0)

    with caplog.at_level(logging.ERROR, logger="base.services.relay_runs"):
        assert scheduler.run_due(at(10, 0), scope=A, declared=declared) == []

    assert "test.tick" in caplog.text
    assert next_run() == at(10, 1)
    assert scheduler.run_due(at(10, 0, 30), scope=A, declared=declared) == []


@HUB_DB
def test_a_read_that_fails_is_logged_and_its_task_keeps_to_its_cron(work, monkeypatch, caplog):
    def broken(ctx, data):
        list(TaskSchedule.objects.raw("SELECT id FROM no_such_table"))

    register(monkeypatch, WHEN, broken)
    declared = [on_demand("*/5 * * * *")]
    scheduler.sync(at(10, 0), declared=declared)
    TaskSchedule.objects.update(next_run=None)

    with caplog.at_level(logging.ERROR, logger="base.scheduler"):
        scheduler.refresh(at(10, 1), scope=A, declared=declared)

    assert WHEN in caplog.text
    assert next_run() == at(10, 5)
    # The run's transaction outlives the read that failed in it: the task runs and moves on.
    assert scheduler.run_due(at(10, 5), scope=A, declared=declared) == ["test.tick"]
    assert next_run() == at(10, 10)


@HUB_DB
def test_a_refresh_that_finds_the_same_time_writes_nothing(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)
    scheduler.refresh(at(9, 59, 40), scope=A, declared=declared)

    with CaptureQueriesContext(connections[current_alias()]) as sent:
        scheduler.refresh(at(9, 59, 50), scope=A, declared=declared)

    assert [query["sql"] for query in sent if query["sql"].lstrip().upper().startswith("UPDATE")] == []
    assert next_run() is None


# ── Who it leaves as it was ────────────────────────────────────────────────────────────────────


@HUB_DB
def test_a_task_without_pending_keeps_to_its_cron(work):
    declared = [on_its_cron()]
    scheduler.sync(at(9, 59, 30), declared=declared)

    scheduler.refresh(at(9, 59, 40), scope=A, declared=declared)
    assert next_run() == at(10, 0)

    assert scheduler.run_due(at(10, 0), scope=A, declared=declared) == ["test.tick"]
    assert next_run() == at(10, 1)


@HUB_DB
def test_the_refresh_leaves_a_task_of_an_app_that_is_off_as_it_was(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)

    scheduler.refresh(at(9, 59, 40), scope=A, active=frozenset({"other"}), declared=declared)

    assert next_run() == at(10, 0)


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("plan_with_room")
def test_the_refresh_leaves_a_row_another_worker_holds_without_waiting_for_it(work):
    declared = [on_demand()]
    scheduler.sync(at(9, 59, 30), declared=declared)
    outcome: list = [None]

    with atomic():
        TaskSchedule.objects.select_for_update().get(app_label="test", name="tick")
        other = in_a_thread(lambda: scheduler.refresh(at(9, 59, 40), scope=A, declared=declared), outcome)
        other.start()
        other.join(timeout=THREAD_WAIT_SECONDS)
        waited = other.is_alive()

    assert not waited and outcome == [None]
    assert next_run() == at(10, 0)


# ── The check of the declarations ──────────────────────────────────────────────────────────────


def errors_of(*entries) -> list[tuple[str, str]]:
    config = types.SimpleNamespace(label="test", scheduled_tasks=list(entries))
    return [(error.id, error.msg) for error in scheduler.scheduled_task_errors([config])]


def entry(**changes) -> dict:
    return {"name": "tick", "operation": TICK, "cron": "* * * * *", "catch_up": "collapse", "pending": WHEN, **changes}


def test_a_task_may_name_the_read_that_says_when_it_has_work(work):
    assert errors_of(entry()) == []


@pytest.mark.parametrize(
    ("pending", "why"),
    [
        ("test.work.nothing", "unknown"),
        ("other.work.when", "another app's"),
        (TICK, "a command"),
        ("test.work.needs", "needs an input"),
        ("test.work.count", "says no time"),
        (["test.work.when"], "not a name"),
    ],
    ids=["unknown", "another-app", "command", "needs-input", "no-at", "not-a-name"],
)
def test_the_read_is_a_query_of_the_same_app_without_input_that_says_a_time(work, monkeypatch, pending, why):
    register(monkeypatch, "other.work.when", lambda ctx, data: {"at": None})
    register(monkeypatch, "test.work.needs", lambda ctx, data: {"at": None}, takes=NeedsIn)
    register(monkeypatch, "test.work.count", lambda ctx, data: {"count": 0}, output=Count)

    [(code, message)] = errors_of(entry(pending=pending))

    assert code == "base.E022", why
    assert "test.tick" in message
