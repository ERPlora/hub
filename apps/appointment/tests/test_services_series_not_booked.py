"""«This and all following» on another day of the week (APPOINTMENT-F14): the new dates that could not be booked come
back with their reason, as when the series is created."""

import datetime as dt

import pytest

from .conftest import HUB_DB, MONDAY, at, make_appointment, make_settings, run
from .test_services_recurring import create

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]

WEDNESDAY = MONDAY + dt.timedelta(days=2)
WEEK = dt.timedelta(weeks=1)


def to_wednesdays(series) -> object:
    return run(
        "appointment.recurring.update", {"id": str(series.id), "from_date": MONDAY.isoformat(), "day_of_week": 2}
    )


def test_a_new_date_that_is_taken_is_listed_with_its_reason(salon):
    series = create(salon, max_occurrences=3).recurring
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(WEDNESDAY + WEEK, "10:00"))
    out = to_wednesdays(series)
    assert (out.cancelled, out.booked, out.skipped) == (3, 2, [])
    assert [(date.occurrence_date, date.code) for date in out.not_booked] == [(WEDNESDAY + WEEK, "overlap")]
    assert out.not_booked[0].message


def test_nothing_is_listed_when_every_new_date_is_booked(salon):
    out = to_wednesdays(create(salon, max_occurrences=3).recurring)
    assert (out.booked, out.not_booked) == (3, [])


def test_a_paused_series_books_nothing_and_lists_nothing(salon):
    series = create(salon, max_occurrences=3).recurring
    run("appointment.recurring.deactivate", {"id": str(series.id)})
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(WEDNESDAY + WEEK, "10:00"))
    out = to_wednesdays(series)
    assert (out.booked, out.not_booked) == (0, [])


def test_more_new_dates_than_one_run_books_says_from_which_they_are_missing(salon):
    make_settings(max_advance_booking=365)
    series = create(salon, frequency="daily", day_of_week=None, max_occurrences=None).recurring
    out = run("appointment.recurring.update", {"id": str(series.id), "from_date": MONDAY.isoformat(), "time": "12:00"})
    assert (out.moved, out.booked) == (50, 50)
    assert out.next_from == MONDAY + dt.timedelta(days=100)


def test_nothing_is_missing_when_the_run_books_them_all(salon):
    assert to_wednesdays(create(salon, max_occurrences=3).recurring).next_from is None
