"""When the review of forgotten days has something to do (ATTENDANCE-F05).

The task ``review_stale`` names, as its ``pending``, ``attendance.record.next_review``: the first time a working day
still open has been open longer than the hours of the settings, read from the same open days the review takes; none
when no day is open. So the worker never enters the business for it while nobody is clocked in, and comes at the first
quarter of an hour after a day is forgotten. Clocking in, correcting a day back to open and saving the hours record
their event, whose notice brings the visit that works the time out again.
"""

import datetime as dt

import pytest
from live.context import system_context

from apps.attendance import events
from apps.attendance.models import Record
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import HUB_DB, A, outbox, run, utc

pytestmark = HUB_DB

NEXT_REVIEW = "attendance.record.next_review"
TASK = "attendance.review_stale"
ATTENDANCE = frozenset({"attendance"})


def first() -> dt.datetime | None:
    return run(NEXT_REVIEW, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="attendance", name="review_stale").next_run


def open_day(member, clock_in: str) -> Record:
    at = utc(clock_in)
    return Record.objects.create(member=member, clock_in_at=at, work_date=at.date())


@pytest.fixture
def worker(monkeypatch, clock):
    """Attendance's task, scheduled as the worker does at 06:01 UTC."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    started = clock("2026-10-06T06:01")
    scheduler.sync(started, declared=[task for task in scheduler.tasks() if task.app_label == "attendance"])
    return started


def test_the_review_of_forgotten_days_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "attendance"]

    assert (task.name, task.cron, task.pending) == ("review_stale", "*/15 * * * *", NEXT_REVIEW)


def test_with_no_day_open_it_says_no_time_and_the_task_has_no_next_run(worker, person):
    ana, _ = person()
    luis, _ = person("Luis", "Pérez")
    closed = open_day(ana, "2026-10-05T07:00")
    Record.objects.filter(pk=closed.pk).update(clock_out_at=utc("2026-10-05T15:00"), status=Record.Status.CLOSED)
    forgotten = open_day(luis, "2026-10-04T07:00")
    Record.objects.filter(pk=forgotten.pk).update(status=Record.Status.NEEDS_REVIEW)

    assert first() is None
    scheduler.refresh(worker, scope=A, active=ATTENDANCE)
    assert next_run() is None


def test_the_first_open_day_past_the_hours_of_the_settings(person):
    ana, _ = person()
    luis, _ = person("Luis", "Pérez")
    marta, _ = person("Marta", "Ruiz")
    open_day(ana, "2026-10-06T07:00")
    open_day(luis, "2026-10-06T05:30")
    forgotten = open_day(marta, "2026-10-05T01:00")
    Record.objects.filter(pk=forgotten.pk).update(status=Record.Status.NEEDS_REVIEW)

    assert first() == utc("2026-10-06T17:30")
    run("attendance.settings.update", {"auto_close_after_hours": 8})
    assert first() == utc("2026-10-06T13:30")


def test_once_the_day_is_closed_it_says_no_time_again(person, clock):
    _, ctx = person()
    clock("2026-10-06T07:00")
    run("attendance.record.clock_in", {}, ctx)
    assert first() == utc("2026-10-06T19:00")

    clock("2026-10-06T15:00")
    run("attendance.record.clock_out", {}, ctx)
    assert first() is None


def test_a_day_clocked_in_and_forgotten_is_flagged_at_the_first_quarter_after_its_hours(worker, person, clock):
    ana, ctx = person()
    clocked_in = clock(utc("2026-10-06T07:00") + dt.timedelta(seconds=30))
    run("attendance.record.clock_in", {}, ctx)
    # The clock-in records its event: its notice brings the visit that works the time out again.
    assert [name for name, _ in outbox()] == [events.CLOCKED_IN]

    scheduler.refresh(clocked_in, scope=A, active=ATTENDANCE)
    due = utc("2026-10-06T19:15")
    assert next_run() == due

    clock(due)
    assert scheduler.run_due(due, scope=A, active=ATTENDANCE) == [TASK]

    day = Record.objects.get(member=ana)
    assert (day.status, day.clock_out_at) == (Record.Status.NEEDS_REVIEW, None)
    assert [payload for name, payload in outbox() if name == events.RECORD_FLAGGED] == [
        {"id": str(day.id), "member_id": str(ana.id)}
    ]
    assert next_run() is None
