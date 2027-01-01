"""The days of the week as the Hub says them, Monday = 0 as ``datetime.date.weekday()``: CLDR's names with a capital
(«Jueves»), never a list of our own to translate.

A model field that stores a day takes ``weekdays`` as its ``choices`` and a schema declares it as ``Weekday``: with
both, the assistant's card names the day («Viernes») instead of its number. A day numbered as ISO 8601 does (Monday =
1), the same with ``iso_weekdays`` and ``IsoWeekday``. Migrations point at the choices by their path: moving or renaming
them breaks them.
"""

from typing import Annotated, Literal

from babel.dates import get_day_names
from django.utils.text import capfirst
from django.utils.translation import get_language
from pydantic import Field

from base.business import babel_locale

#: A day of the week in a schema: one of its seven numbers. Declared as a closed list (``enum``) without making the
#: check strict, so a query string's «4» is still read as 4.
Weekday = Annotated[
    int, Field(ge=0, le=6, description="0 = Monday … 6 = Sunday.", json_schema_extra={"enum": list(range(7))})
]
#: The same, numbered as ISO 8601 numbers the week: 1 = Monday … 7 = Sunday.
IsoWeekday = Annotated[
    int, Field(ge=1, le=7, description="1 = Monday … 7 = Sunday.", json_schema_extra={"enum": list(range(1, 8))})
]


def numbering(schema: dict) -> Literal["weekday", "iso_weekday"] | None:
    """How the datum ``schema`` declares numbers the days of the week, as ``Weekday`` or as ``IsoWeekday``; none when it
    is no day."""
    match schema.get("enum"):
        case [0, 1, 2, 3, 4, 5, 6]:
            return "weekday"
        case [1, 2, 3, 4, 5, 6, 7]:
            return "iso_weekday"
    return None


def weekday_name(day: int, language: str | None = None) -> str:
    """The day ``day`` in ``language``, or in the active one."""
    return capfirst(get_day_names("wide", locale=babel_locale(language or get_language()))[day])


def weekdays() -> list[tuple[int, str]]:
    """The seven days as a field's ``choices``: a callable, so they are said in the language active when read."""
    return [(day, weekday_name(day)) for day in range(7)]


def iso_weekdays() -> list[tuple[int, str]]:
    """The seven days as ``weekdays``, numbered from 1 (ISO 8601)."""
    return [(day + 1, name) for day, name in weekdays()]
