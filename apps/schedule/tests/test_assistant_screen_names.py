"""Whether the business is open, which rule decided it and why a special day was not added reach the assistant's model
in words, never by codes such as «outside_hours», «special_day» or «already_exists»."""

import pytest

from base.tests.screen_read import read_as

WHY = {
    "open_interval": "Abierto",
    "overnight_open": "Abierto pasada la medianoche",
    "outside_hours": "Cerrado a esta hora",
    "closed_today": "Cerrado hoy",
    "no_hours": "Sin horario",
    "exception_closed": "Cerrado por un día especial",
    "exception_hours": "Horario de un día especial",
}
RULE = {"special_day": "Día especial", "override": "Horario cambiado para el día", "weekly": "Horario semanal", "none": "Sin horario"}


@pytest.mark.parametrize("code", list(WHY))
def test_why_the_business_is_open_or_closed_reaches_the_model_in_words(code):
    assert read_as("schedule.business.is_open", {"code": code}, "es") == {"code": WHY[code]}


@pytest.mark.parametrize("code", list(RULE))
def test_the_rule_that_decides_a_day_reaches_the_model_in_words(code):
    assert read_as("schedule.business.is_open", {"source": code}, "es") == {"source": RULE[code]}
    assert read_as("schedule.hours.for_range", {"days": [{"source": code}]}, "es") == {"days": [{"source": RULE[code]}]}


@pytest.mark.parametrize(("code", "said"), [("already_exists", "Ya existía"), ("invalid_hours", "Horario no válido")])
def test_why_a_special_day_was_not_added_reaches_the_model_in_words(code, said):
    answer = {"skipped": [{"code": code}]}
    assert read_as("schedule.special_day.bulk_create", answer, "es") == {"skipped": [{"code": said}]}
