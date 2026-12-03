"""When the release of the reservations nobody confirmed has something to do (RESERVATION-F13).

The task ``release_unconfirmed_reservations`` names, as its ``pending``, ``reservation.reservation.next_release``: the
first time a pending reservation is past its time by more than the book's window, read from the same pending
reservations the release takes and on the business's wall clock; none when no reservation is pending. So the worker
never enters the business for it while nothing waits for a confirmation, and comes at the first quarter of an hour
after a window ends. Booking, changing a booking and saving the window record their event, whose notice brings the visit
that works the time out again.
"""

import datetime as dt

import pytest
from live.context import system_context

from apps.reservation import events as E
from apps.reservation.models import Reservation
from base import scheduler
from base.models.scheduler import TaskSchedule

from .conftest import (
    CLOCKS_FORWARD,
    HUB_DB,
    NOW,
    TODAY,
    A,
    book,
    events,
    make_reservation,
    pin_clock,
    run,
    set_rules,
)

pytestmark = HUB_DB

NEXT_RELEASE = "reservation.reservation.next_release"
TASK = "reservation.release_unconfirmed_reservations"
RESERVATIONS = frozenset({"reservation"})


def first() -> dt.datetime | None:
    return run(NEXT_RELEASE, {}, system_context(A)).at


def next_run() -> dt.datetime | None:
    return TaskSchedule.objects.get(app_label="reservation", name="release_unconfirmed_reservations").next_run


def utc(text: str) -> dt.datetime:
    return dt.datetime.fromisoformat(text).replace(tzinfo=dt.UTC)


@pytest.fixture
def worker(monkeypatch):
    """Reservations' task, scheduled as the worker does at 12:00 in Madrid (10:00 UTC)."""
    # Inside the test's transaction a released connection could not be opened again.
    monkeypatch.setattr(scheduler, "close_old_connections", lambda: None)
    scheduler.sync(NOW, declared=[task for task in scheduler.tasks() if task.app_label == "reservation"])


def test_the_release_of_unconfirmed_reservations_says_when_it_has_work():
    (task,) = [task for task in scheduler.tasks() if task.app_label == "reservation"]

    assert (task.name, task.cron, task.pending) == ("release_unconfirmed_reservations", "*/15 * * * *", NEXT_RELEASE)


@pytest.mark.usefixtures("worker")
def test_with_nothing_pending_it_says_no_time_and_the_task_has_no_next_run():
    make_reservation(date=TODAY, time="11:00", status="confirmed")
    make_reservation(date=TODAY, time="11:15", status="cancelled")
    make_reservation(date=TODAY, time="11:30", is_deleted=True)

    assert first() is None
    scheduler.refresh(NOW, scope=A, active=RESERVATIONS)
    assert next_run() is None


def test_the_first_pending_one_past_its_time_by_the_book_s_window():
    make_reservation(date=TODAY, time="12:05")
    make_reservation(date=TODAY, time="11:50")
    make_reservation()
    make_reservation(date=TODAY, time="11:00", status="confirmed")

    # 11:50 in Madrid is 09:50 UTC; the window's 15 minutes end at 10:05.
    assert first() == utc("2026-10-14T10:05")
    set_rules(no_show_window_minutes=30)
    assert first() == utc("2026-10-14T10:20")


def test_the_time_it_says_counts_real_time_the_night_the_clocks_go_forward():
    # 01:50 winter time is 00:50 UTC: its window ends at 01:05 UTC, 03:05 summer time.
    make_reservation(date=CLOCKS_FORWARD, time="01:50")

    assert first() == utc("2026-03-29T01:05")


@pytest.mark.usefixtures("week")
def test_once_the_reservation_is_confirmed_it_says_no_time_again():
    booked = book()
    # Tomorrow at 21:00 in Madrid is 19:00 UTC.
    assert first() == utc("2026-10-15T19:15")

    run("reservation.reservation.confirm", {"id": str(booked.id)})
    assert first() is None


@pytest.mark.usefixtures("week", "worker")
def test_a_booking_nobody_confirms_is_released_at_the_first_quarter_after_its_window(monkeypatch):
    set_rules(no_show_window_minutes=20)
    booked = book()
    # Booking records its event: its notice brings the visit that works the time out again.
    assert E.RESERVATION_CREATED in events()

    scheduler.refresh(NOW, scope=A, active=RESERVATIONS)
    due = utc("2026-10-15T19:30")
    assert next_run() == due

    pin_clock(monkeypatch, due)
    assert scheduler.run_due(due, scope=A, active=RESERVATIONS) == [TASK]

    row = Reservation.objects.get(pk=booked.id)
    assert (row.status, row.cancellation_reason) == ("cancelled", "unconfirmed")
    assert E.RESERVATION_UNCONFIRMED_RELEASED in events()
    assert next_run() is None
