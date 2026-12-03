"""When the daily auto-close has something to do (CASH_REGISTER-F10).

The task ``auto_close_sessions`` names, as its ``pending``, ``cash_register.session.next_auto_close``: with the daily
auto-close on, the first cut-off after the opening of the oldest open session, the one that closes it; none with no
session open or the setting off. So the worker never enters the business for it while there is nothing to close, and
comes at the cut-off. Opening, closing and saving the settings record their event, whose notice brings the visit that
works the time out again.
"""

import datetime as dt

import pytest
from django.utils import timezone
from live.context import system_context
from live.operations import get

from apps.cash_register.models import Session
from apps.cash_register.queries.auto_close import next_cut_off
from apps.cash_register.tests.conftest import HUB_DB, A, ctx_for, events, open_session, run, settings
from base import scheduler
from base.models.scheduler import TaskSchedule

pytestmark = HUB_DB

NEXT = "cash_register.session.next_auto_close"
TASK = "auto_close_sessions"
CASH = frozenset({"cash_register"})
FOUR = dt.time(4, 0)


def local(day: int, hour: int, minute: int = 0) -> dt.datetime:
    """A moment of October 2026 on the business's clock (Madrid, the zone of business A in these tests)."""
    return dt.datetime(2026, 10, day, hour, minute, tzinfo=timezone.get_default_timezone())


def first() -> dt.datetime | None:
    return run(NEXT, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="cash_register", name=TASK).next_run


def opened_at(moment: dt.datetime) -> None:
    Session.objects.filter(status=Session.Status.OPEN).update(opened_at=moment)


@pytest.fixture
def clock(monkeypatch):
    """``clock(instant)`` freezes ``timezone.now`` at ``instant``."""

    def freeze(instant: dt.datetime) -> dt.datetime:
        monkeypatch.setattr(timezone, "now", lambda: instant)
        return instant

    return freeze


@pytest.fixture
def worker(monkeypatch):
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)


def test_the_auto_close_runs_on_demand_at_most_every_five_minutes():
    [task] = [task for task in scheduler.tasks() if task.app_label == "cash_register"]

    assert (task.name, task.cron, task.pending) == (TASK, "*/5 * * * *", NEXT)


def test_only_the_system_reads_when_it_has_work():
    op = get(NEXT)

    assert (op.kind, op.expose_api) == ("query", False)
    assert not ctx_for("hub_owner").has(op.permission)


def test_the_next_cut_off_is_today_at_its_hour_or_tomorrow_from_it_on():
    assert next_cut_off(local(14, 3, 30), FOUR) == local(14, 4)
    assert next_cut_off(local(14, 9, 30), FOUR) == local(15, 4)
    # Opened at the cut-off itself, it is not open from before it: the next one closes it.
    assert next_cut_off(local(14, 4), FOUR) == local(15, 4)


def test_with_no_session_open_it_says_no_time():
    settings(auto_close_enabled=True, auto_close_time="04:00")

    assert first() is None


def test_with_the_auto_close_off_it_says_no_time_even_with_a_session_open():
    open_session()

    assert first() is None


def test_the_first_cut_off_after_the_open_session_was_opened():
    settings(auto_close_enabled=True, auto_close_time="04:00")
    open_session()
    opened_at(local(14, 9, 30))

    assert first() == local(15, 4)

    opened_at(local(14, 3, 30))
    assert first() == local(14, 4)


def test_a_session_forgotten_for_days_has_its_cut_off_already_gone():
    settings(auto_close_enabled=True, auto_close_time="04:00")
    open_session()
    opened_at(local(10, 20))

    assert first() == local(11, 4)


def test_the_hour_of_the_settings_moves_it():
    settings(auto_close_enabled=True, auto_close_time="04:00")
    open_session()
    opened_at(local(14, 9, 30))

    settings(auto_close_time="23:00")

    assert first() == local(14, 23)


def test_closing_the_session_or_turning_the_auto_close_off_leaves_no_time():
    settings(auto_close_enabled=True, auto_close_time="04:00")
    open_session()
    assert first() is not None

    settings(auto_close_enabled=False)
    assert first() is None

    settings(auto_close_enabled=True)
    run("cash_register.session.close", {"closing_balance": 10000})
    assert first() is None


def test_with_nothing_to_close_the_task_keeps_no_time():
    settings(auto_close_enabled=True, auto_close_time="04:00")
    now = timezone.now()
    scheduler.sync(now)

    scheduler.refresh(now, scope=A, active=CASH)

    assert next_run() is None


@pytest.mark.usefixtures("worker")
def test_a_session_left_open_brings_the_task_to_its_cut_off_and_it_closes_by_itself_there(clock):
    clock(local(14, 22, 10))
    scheduler.sync(local(14, 22, 10))
    settings(auto_close_enabled=True, auto_close_time="04:00")
    session = open_session()
    assert [event["session_id"] for event in events("cash_register.session.opened")] == [str(session.id)]

    scheduler.refresh(local(14, 22, 10), scope=A, active=CASH)
    assert next_run() == local(15, 4)

    cut = clock(local(15, 4))
    assert scheduler.run_due(cut, scope=A, active=CASH) == [f"cash_register.{TASK}"]

    closed = Session.objects.get(pk=session.id)
    assert (closed.status, closed.auto_closed, closed.closed_at) == ("closed", True, cut)
    assert next_run() is None
