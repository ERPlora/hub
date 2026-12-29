"""What the assistant hears once it books a repeating appointment's dates (APPOINTMENT-F12, F13, BASE-F99): the first and
the last date it really booked. The booking window's end (``to``) was the only date that looked like an end, so three
Fridays of January were told as ending on 26 February (hub#5139)."""

import datetime as dt
import json

import pytest
from live.operations import get

from base.tests.test_assistant_yes_for_its_card import yes_to_its_card

from .conftest import HUB_DB, MONDAY, ctx_for, make_settings, make_special_day, run

pytestmark = [HUB_DB, pytest.mark.usefixtures("anytime")]

CREATE = "appointment.recurring.create"
MATERIALIZE = "appointment.recurring.materialize"
WINDOW = 60


def week(number: int) -> dt.date:
    """The series' date ``number`` weeks after its first one."""
    return MONDAY + dt.timedelta(weeks=number)


@pytest.fixture
def person(make_user):
    """Who asks the assistant: the business's admin, a person with an account."""
    make_settings(max_advance_booking=WINDOW)
    return ctx_for(language="es", actor=make_user("admin"))


def heard(person, write: str, arguments: dict) -> dict:
    """What the model reads of ``write`` once the person says yes to its card."""
    plan = yes_to_its_card(person, write, arguments)
    assert [ran["outcome"] for ran in plan["executed"]] == ["ok"], plan
    return json.loads(plan["append"][0]["content"])


def weekly(**extra) -> dict:
    return {
        "customer": "Lucía",
        "services": [{"service": "Haircut"}],
        "staff": "Ana",
        "frequency": "weekly",
        "start_date": MONDAY.isoformat(),
        "time": "10:00",
        **extra,
    }


def dates_told(answer: dict) -> tuple:
    return answer["booked"], answer["first_booked"], answer["last_booked"]


# 00:30 on the business's clock is still the day before in UTC: the date told is the business's.
@pytest.mark.parametrize("time", ["10:00", "00:30"])
def test_a_series_that_ends_before_the_window_is_told_by_its_own_last_date(salon, person, time):
    answer = heard(person, CREATE, weekly(max_occurrences=3, time=time))
    assert dates_told(answer) == (3, week(0).isoformat(), week(2).isoformat())
    assert answer["to"] > answer["last_booked"]


def test_a_series_with_no_end_is_told_up_to_the_last_date_it_booked_in_the_window(salon, person):
    answer = heard(person, CREATE, weekly())
    assert answer["booked"] > 3
    assert dates_told(answer)[1:] == (week(0).isoformat(), week(answer["booked"] - 1).isoformat())
    assert answer["last_booked"] <= answer["to"] < week(answer["booked"]).isoformat()


def test_the_dates_that_did_not_fit_are_neither_the_first_nor_the_last(salon, person):
    make_special_day(week(0), "Holiday")
    make_special_day(week(3), "Holiday")
    answer = heard(person, CREATE, weekly(max_occurrences=4))
    assert dates_told(answer) == (2, week(1).isoformat(), week(2).isoformat())
    assert [skip["occurrence_date"] for skip in answer["skipped"]] == [week(0).isoformat(), week(3).isoformat()]


def test_a_series_with_no_date_booked_tells_none(salon, person):
    make_special_day(week(0), "Holiday")
    assert dates_told(heard(person, CREATE, weekly(max_occurrences=1))) == (0, None, None)


def test_a_series_that_starts_beyond_the_window_tells_none(salon, person):
    make_settings(max_advance_booking=1)
    answer = heard(person, CREATE, weekly(start_date=week(10).isoformat()))
    assert (dates_told(answer), answer["upcoming_date"]) == ((0, None, None), week(10).isoformat())


def test_booking_the_missing_dates_with_nothing_new_tells_none(salon, person):
    series = run(CREATE, weekly(max_occurrences=3)).recurring
    answer = heard(person, MATERIALIZE, {"id": str(series.id)})
    assert (dates_told(answer), answer["already_booked"]) == ((0, None, None), 3)


def test_booking_the_missing_dates_tells_only_the_ones_it_booked(salon, person):
    series = run(CREATE, weekly()).recurring
    make_settings(max_advance_booking=WINDOW + 14)
    answer = heard(person, MATERIALIZE, {"id": str(series.id)})
    first = answer["already_booked"]
    assert dates_told(answer) == (2, week(first).isoformat(), week(first + 1).isoformat())


@pytest.mark.parametrize("write", [CREATE, MATERIALIZE])
def test_the_tool_says_which_dates_are_booked_and_what_the_windows_end_is(write):
    """The model reads the answer by the names of its data, never by their descriptions: the tool says them."""
    assert (
        "first_booked and last_booked are the first and last dates it booked (empty when it booked none): say those. "
        "to is only the end of the booking window, never the repeating appointment's last date."
    ) in get(write).ai["description"]
