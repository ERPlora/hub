"""A week on an assistant's card: each run of days in a row with the same hours on one line, its first and last day
by their names as the person's language writes an interval, with those hours; a day without hours says only its name.
Used by the card of a person's weekly schedule and by the card of the business's usual week."""

import pytest

from base.assistant.card_week import week_lines

THIN = " "


@pytest.mark.parametrize(
    ("language", "tuesday_to_sunday", "monday"),
    [("es", f"Martes{THIN}–{THIN}Domingo", "Lunes"), ("en", f"Tuesday{THIN}–{THIN}Sunday", "Monday")],
)
def test_a_run_of_days_with_the_same_hours_is_one_line(language, tuesday_to_sunday, monday):
    days = [(day, "12:00–23:30") for day in (6, 2, 1, 3, 4, 5)] + [(0, "Closed")]
    assert week_lines(days, language) == [
        {"days": monday, "hours": "Closed"},
        {"days": tuesday_to_sunday, "hours": "12:00–23:30"},
    ]


def test_days_not_in_a_row_or_with_other_hours_are_lines_of_their_own():
    days = [(0, "10:00–19:00"), (1, "10:00–19:00"), (3, "10:00–19:00"), (5, "10:00–14:00")]
    assert week_lines(days, "es") == [
        {"days": f"Lunes{THIN}–{THIN}Martes", "hours": "10:00–19:00"},
        {"days": "Jueves", "hours": "10:00–19:00"},
        {"days": "Sábado", "hours": "10:00–14:00"},
    ]


def test_a_day_without_hours_says_only_its_name():
    assert week_lines([(1, ""), (2, ""), (4, "")], "es") == [
        {"days": f"Martes{THIN}–{THIN}Miércoles"},
        {"days": "Viernes"},
    ]
