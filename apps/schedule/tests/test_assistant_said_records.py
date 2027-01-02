"""A write of Schedules that takes a special day or a temporary change by the words a person said shows on its card the
one it found, never only those words: «delete the Christmas one» says «Navidad», «the summer hours end on the 20th»
says «Horario de verano». The card reads it as the write will find it, and the write checks it with that same read
before any card: words several records fit, or none, draw no card and the model asks which one; and the yes holds only
for what the card showed (hub#3364, SCHEDULE-F06, SCHEDULE-F13, BASE-F97)."""

import dataclasses

import pytest
from live.context import OperationContext
from live.operations import get

from apps.schedule.tests.conftest import HUB_DB, ctx_for, make_override, make_special_day
from base import cards

pytestmark = HUB_DB

WRITES = [
    "schedule.special_day.delete",
    "schedule.special_day.update",
    "schedule.override.delete",
    "schedule.override.update",
]


def person(language: str = "es", permissions: set[str] | None = None) -> OperationContext:
    ctx = ctx_for(permissions=permissions)
    return dataclasses.replace(ctx, language=language)


def shown(write: str, arguments: dict, language: str) -> dict:
    card = cards.card(get(write), arguments, language, person(language))
    return {field["name"]: field["value"] for field in card["fields"]}


@pytest.fixture
def calendar():
    """Christmas (yearly), Epiphany, the summer hours and some works in March."""
    make_special_day("2025-12-25", "Navidad", recurring_yearly=True)
    make_special_day("2026-01-06", "Reyes")
    make_override("2026-07-01", "2026-08-31", "Horario de verano", ("08:00", "15:00"))
    make_override("2026-03-02", "2026-03-08", "Obras")


FOUND = [
    ("schedule.special_day.delete", {"special_day": "navid"}, {"special_day": "Navidad"}),
    ("schedule.special_day.delete", {"special_day": "2026-01-06"}, {"special_day": "Reyes"}),
    (
        "schedule.special_day.update",
        {"special_day": "2027-12-25", "name": "Nochebuena"},
        {"special_day": "Navidad", "name": "Nochebuena"},
    ),
    ("schedule.override.delete", {"override": "verano"}, {"override": "Horario de verano"}),
    ("schedule.override.delete", {"override": "2026-03-05"}, {"override": "Obras"}),
    ("schedule.override.update", {"override": "obr", "reason": "Reforma"}, {"override": "Obras", "reason": "Reforma"}),
]

#: Words several records fit (two names with «noche», two reasons with «vacaciones»), and words none fits.
SEVERAL = [
    ("schedule.special_day.delete", {"special_day": "noche"}),
    ("schedule.special_day.update", {"special_day": "noche", "name": "Fiesta"}),
    ("schedule.override.delete", {"override": "vacaciones"}),
    ("schedule.override.update", {"override": "vacaciones", "reason": "Cierre"}),
]
NONE = [
    ("schedule.special_day.delete", {"special_day": "Carnaval"}),
    ("schedule.special_day.update", {"special_day": "2026-02-17", "name": "Fiesta"}),
    ("schedule.override.delete", {"override": "Inventario"}),
    ("schedule.override.update", {"override": "2026-10-12", "reason": "Cierre"}),
]


@pytest.mark.parametrize(("write", "arguments", "expected"), FOUND, ids=[f"{w}-{i}" for i, (w, _, _) in enumerate(FOUND)])
@pytest.mark.parametrize("language", ["es", "en"])
def test_what_is_said_by_words_is_shown_as_what_the_write_finds(calendar, write, arguments, expected, language):
    """«navid» is «Navidad», the 25th of December of any year is the yearly Christmas, «verano» is «Horario de
    verano» and a day of March is the works: never the words said."""
    assert shown(write, arguments, language) == expected


