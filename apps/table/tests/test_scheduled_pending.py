"""When the expiry of the tables set aside has something to do (TABLE-F29).

The task ``expire_table_holds`` names, as its ``pending``, ``table.hold.next_expiry``: the earliest end among the
holds still on, the same holds the expiry takes; none when no table is set aside. So the worker never enters the
business for it while nothing is held, and comes at the first hour after a hold's window ends. Setting a table aside
records its event, whose notice brings the visit that works the time out again.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context
from live.models import OutboxEvent
from live.operations import get

from apps.table.models import Hold
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import HUB_DB, A, ctx_for, make_hold, make_table, run

pytestmark = HUB_DB

NEXT_EXPIRY = "table.hold.next_expiry"
TASK = "table.expire_table_holds"
CRON = "0 * * * *"
TABLES = frozenset({"table"})
NOW = dt.datetime(2026, 11, 19, 10, 20, tzinfo=dt.UTC)


@pytest.fixture
def clock(monkeypatch):
    """Freezes ``timezone.now`` at ``NOW``; ``clock.at(moment)`` moves it."""

    class Clock:
        now = NOW

        def at(self, moment: dt.datetime) -> None:
            self.now = moment

    frozen = Clock()
    monkeypatch.setattr(timezone, "now", lambda: frozen.now)
    return frozen


@pytest.fixture
def worker(monkeypatch, clock):
    """Tables' task, scheduled as the worker does at ``NOW``."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOW, declared=[task for task in scheduler.tasks() if task.app_label == "table"])
    return clock


def first() -> dt.datetime | None:
    op = get(NEXT_EXPIRY)
    return op(system_context(A), op.input()).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="table", name="expire_table_holds").next_run


def ends_in(minutes: int) -> dt.datetime:
    return NOW + dt.timedelta(minutes=minutes)


def place(minutes: int) -> dict:
    """What a person asks to set table 6 aside for Pedro, from now until ``minutes`` later."""
    return {
        "table": "6",
        "source_ref": "pedro",
        "held_from": NOW.isoformat(),
        "held_until": ends_in(minutes).isoformat(),
        "party_size": 4,
        "label": "Pedro",
    }


def test_the_expiry_of_the_holds_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "table"]

    assert (task.name, task.cron, task.pending) == ("expire_table_holds", CRON, NEXT_EXPIRY)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT_EXPIRY)

    assert (op.kind, op.expose_api, op.permission) == ("query", False, "table.system")
    assert not ctx_for("hub_owner").has(op.permission)


def test_with_no_table_set_aside_it_says_no_time_and_the_task_has_no_next_run(worker):
    table = make_table("6")
    make_hold(table, starts_in=-60, lasts=120, ref="released", status=Hold.Status.RELEASED)
    make_hold(table, starts_in=-300, lasts=60, ref="expired", status=Hold.Status.EXPIRED)
    make_hold(table, starts_in=-30, lasts=60, ref="seated", status=Hold.Status.CONSUMED)

    assert first() is None
    scheduler.refresh(NOW, scope=A, active=TABLES)
    assert next_run() is None


def test_the_earliest_end_of_a_hold_still_on_even_one_already_past(clock):
    table = make_table("6")
    make_hold(table, starts_in=60, lasts=120, ref="later")
    make_hold(table, starts_in=10, lasts=90, ref="soon")
    make_hold(table, starts_in=0, lasts=5, ref="released", status=Hold.Status.RELEASED)
    assert first() == ends_in(100)

    make_hold(table, starts_in=-180, lasts=60, ref="over")
    assert first() == ends_in(-120)


def test_once_the_hold_is_released_it_says_no_time_again(clock):
    make_table("6")
    run("table.hold.place", place(120))
    assert first() == ends_in(120)

    run("table.hold.release", {"source_ref": "pedro"})
    assert first() is None


def test_a_table_set_aside_expires_at_the_first_hour_after_its_window_and_then_none_waits(worker):
    make_table("6")
    run("table.hold.place", place(150))
    # Setting it aside records its event: its notice brings the visit that works the time out again.
    assert OutboxEvent.objects.filter(name="table.table.held").count() == 1

    scheduler.refresh(NOW, scope=A, active=TABLES)
    due = scheduler.next_after(CRON, ends_in(150))
    assert next_run() == due

    worker.at(due)
    assert scheduler.run_due(due, scope=A, active=TABLES) == [TASK]

    assert Hold.objects.get(source_ref="pedro").status == Hold.Status.EXPIRED
    assert OutboxEvent.objects.filter(name="table.table.hold_released").count() == 1
    assert next_run() is None
