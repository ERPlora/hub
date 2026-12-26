"""«This and all following» on a date taken to another day (APPOINTMENT-F04, F14): that appointment goes to the day it
was taken to, and the series follows it from there."""

import datetime as dt

import pytest
from live.errors import Conflict, InvalidPayload

from apps.appointment.models.appointments import Appointment, History
from apps.appointment.models.series import Recurring

from .conftest import HUB_DB, MONDAY, at, make_appointment, make_settings, run
from .test_services_recurring import create

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]

FRIDAY = MONDAY + dt.timedelta(days=4)


def weeks(count: int) -> dt.timedelta:
    return dt.timedelta(weeks=count)


def days(count: int) -> dt.timedelta:
    return dt.timedelta(days=count)


def series_on_fridays(salon, **extra) -> str:
    rule = {"start_date": FRIDAY.isoformat(), "day_of_week": None, "max_occurrences": 3, **extra}
    return str(create(salon, **rule).recurring.id)


def take(series: str, from_date: dt.date, moves_to: dt.date, **extra):
    return run(
        "appointment.recurring.update",
        {"id": series, "from_date": from_date.isoformat(), "moves_to": moves_to.isoformat(), **extra},
    )


def booked_days() -> list[dt.date]:
    live = Appointment.objects.filter(status="confirmed", recurring__isnull=False).order_by("start")
    assert all(item.occurrence_date == item.start.astimezone(at(MONDAY, "10:00").tzinfo).date() for item in live)
    return [item.occurrence_date for item in live]


@pytest.mark.parametrize("shift", [-1, 1])
def test_the_appointment_goes_to_its_new_day_that_same_week_and_the_rest_follow(salon, shift):
    series = series_on_fridays(salon)
    second = Appointment.objects.get(recurring_id=series, occurrence_date=FRIDAY + weeks(1))
    out = take(series, FRIDAY + weeks(1), FRIDAY + weeks(1) + days(shift), time="12:00")
    assert booked_days() == [FRIDAY, FRIDAY + weeks(1) + days(shift), FRIDAY + weeks(2) + days(shift)]
    assert (out.moved, out.cancelled, out.booked, out.skipped) == (1, 1, 1, [])
    second.refresh_from_db()  # The same appointment, moved: its number and its history stay.
    assert (second.status, second.start) == ("confirmed", at(FRIDAY + weeks(1) + days(shift), "12:00"))
    assert History.objects.filter(appointment=second, action="rescheduled").count() == 1
    assert out.recurring.day_of_week == (FRIDAY + days(shift)).weekday()


@pytest.mark.parametrize("shift", [-1, 1])
def test_the_first_date_takes_the_whole_series_with_it(salon, shift):
    series = series_on_fridays(salon)
    out = take(series, FRIDAY, FRIDAY + days(shift))
    assert str(out.recurring.id) == series
    assert booked_days() == [FRIDAY + days(shift) + weeks(week) for week in range(3)]


@pytest.mark.parametrize("shift", [-1, 1])
def test_a_series_every_two_weeks_keeps_its_weeks(salon, shift):
    series = series_on_fridays(salon, frequency="biweekly")
    take(series, FRIDAY + weeks(2), FRIDAY + weeks(2) + days(shift))
    assert booked_days() == [FRIDAY, FRIDAY + weeks(2) + days(shift), FRIDAY + weeks(4) + days(shift)]


@pytest.mark.parametrize("shift", [-1, 1])
def test_a_monthly_series_repeats_on_the_new_day_of_the_month(salon, shift):
    make_settings(max_advance_booking=90)
    series = series_on_fridays(salon, frequency="monthly", max_occurrences=2)
    take(series, FRIDAY, FRIDAY + days(shift))
    first, second = booked_days()
    assert first == FRIDAY + days(shift)
    assert (second.month, second.day) == (first.month % 12 + 1, first.day)


def test_a_last_date_before_the_new_day_goes_with_it(salon):
    series = series_on_fridays(salon, max_occurrences=None, end_date=(FRIDAY + weeks(1)).isoformat())
    out = take(series, FRIDAY + weeks(1), FRIDAY + weeks(1) + days(1))
    assert booked_days() == [FRIDAY, FRIDAY + weeks(1) + days(1)]
    assert out.recurring.end_date == FRIDAY + weeks(1) + days(1)


def test_a_last_date_asked_for_before_the_new_day_is_refused_on_its_field(salon):
    series = series_on_fridays(salon)
    with pytest.raises(InvalidPayload) as refused:
        take(series, FRIDAY, FRIDAY + days(1), end_date=FRIDAY.isoformat())
    assert "end_date" in refused.value.fields


def test_a_new_day_that_is_taken_is_refused_and_nothing_changes(salon):
    series = series_on_fridays(salon)
    make_appointment(salon.lucia, salon.ana, [salon.cut], at(FRIDAY - days(1), "10:00"))
    with pytest.raises(Conflict) as refused:
        take(series, FRIDAY, FRIDAY - days(1))
    assert refused.value.code == "appointment.overlap"
    assert booked_days() == [FRIDAY + weeks(week) for week in range(3)]
    assert Recurring.objects.count() == 1


def test_a_day_the_series_already_holds_is_refused(salon):
    series = series_on_fridays(salon, frequency="daily")
    with pytest.raises(Conflict):
        take(series, FRIDAY, FRIDAY + days(1), time="16:00")
    assert booked_days() == [FRIDAY + days(day) for day in range(3)]


def test_a_paused_series_still_moves_the_appointment_taken(salon):
    series = series_on_fridays(salon)
    run("appointment.recurring.deactivate", {"id": series})
    out = take(series, FRIDAY + weeks(2), FRIDAY + weeks(2) - days(1))
    assert out.recurring.is_active is False
    assert booked_days() == [FRIDAY, FRIDAY + weeks(1), FRIDAY + weeks(2) - days(1)]


@pytest.mark.parametrize("status", ["in_progress", "completed", "cancelled"])
def test_an_appointment_that_can_no_longer_move_refuses_the_whole_edit(salon, status):
    series = series_on_fridays(salon)
    Appointment.objects.filter(recurring_id=series, occurrence_date=FRIDAY + weeks(1)).update(status=status)
    with pytest.raises(Conflict) as refused:
        take(series, FRIDAY + weeks(1), FRIDAY + weeks(1) + days(1))
    assert refused.value.code == "appointment.cannot_reschedule"
    assert booked_days() == [FRIDAY, FRIDAY + weeks(2)]  # No second appointment that week, on the new day.
    assert Recurring.objects.count() == 1


def test_a_day_before_dates_that_stay_books_every_week_from_it(salon):
    series = series_on_fridays(salon, max_occurrences=None)
    out = take(series, FRIDAY + weeks(2), FRIDAY + days(1))
    following = Appointment.objects.filter(recurring_id=out.recurring.id, status="confirmed").order_by("start")
    assert [item.occurrence_date for item in following][:3] == [FRIDAY + days(1) + weeks(week) for week in range(3)]
