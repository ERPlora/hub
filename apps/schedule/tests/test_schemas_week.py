"""A day of the week, by number or by name, and several days of the week saved at once (SCHEDULE-F14)."""

import pytest

from apps.schedule.schemas.week import SetDayIn, SetDaysIn

from .test_schemas_fields import errors


@pytest.mark.parametrize(
    ("value", "weekday"),
    [
        (0, 0),
        ("6", 6),
        ("monday", 0),
        ("Lunes", 0),
        ("miércoles", 2),
        ("miercoles", 2),
        ("Sun", 6),
        ("sábado", 5),
        ("el lunes", 0),
        ("El Sábado", 5),
        ("the sunday", 6),
    ],
)
def test_a_weekday_is_a_number_or_its_name_in_english_or_spanish(value, weekday):
    assert (
        SetDayIn.model_validate({"weekday": value, "is_closed": True}).weekday
        == weekday
    )


@pytest.mark.parametrize("value", [7, -1, "someday", ""])
def test_a_weekday_out_of_the_week_is_refused(value):
    assert "weekday" in errors(SetDayIn, weekday=value, is_closed=True)


def test_a_week_saved_at_once_says_each_day_once():
    """«Monday» and «lunes» are the same day: two hours for one day would leave one of them unsaid."""
    refused = errors(SetDaysIn, days=[{"weekday": 0, "is_closed": True}, {"weekday": "lunes", "is_closed": True}])
    assert refused == {"days": "Each weekday can appear only once."}


@pytest.mark.parametrize("days", [[], [{"weekday": day % 7, "is_closed": True} for day in range(8)]])
def test_a_week_saved_at_once_has_one_to_seven_days(days):
    assert "days" in errors(SetDaysIn, days=days)


def test_a_day_whose_hours_are_not_valid_refuses_the_whole_week_under_its_place():
    refused = errors(SetDaysIn, days=[{"weekday": 0, "is_closed": True}, {"weekday": 1}])
    assert refused == {"days.1.intervals": "An open day needs at least one opening interval."}
