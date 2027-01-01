"""What several schemas of the schedule app share: messages, limits of the calendar, field types, descriptions,
the titles and marks of the assistant's card, the page of a list and its checks of dates."""

import datetime as dt
from typing import Annotated, Any, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, ValidationInfo

from base.schemas.assistant import names

T = TypeVar("T")
RANGE_BACKWARDS = _("The end date cannot be before the start date.")
OUT_OF_CALENDAR = _("Choose a date between 1900 and 2200.")

#: The days «is it open?» and the hours of a range answer for: far beyond any booking, and far from the
#: ends of Python's calendar (year 1, year 9999), where a day more or an hour of offset overflows.
MIN_DATE = dt.date(1900, 1, 1)
MAX_DATE = dt.date(2200, 12, 31)

Direction = Literal["asc", "desc"]
Source = Literal["special_day", "override", "weekly", "none"]

# Descriptions shared by several schemas.
D_IS_CLOSED = (
    "True: closed all day (its intervals are ignored). False: open in its intervals."
)
D_INTERVALS = (
    "The opening intervals, one per stretch (a split shift is two: 10:00–14:00 and 17:00–20:00); at most 12, "
    "in any order. Required when it is open."
)
D_SEARCH = "Free text to search."
D_TIMEZONE = (
    "The business's time zone (IANA name, such as Europe/Madrid): the clock every date and hour here is read on."
)
D_SORT = "Column to sort by; ties keep a stable order by id."

# Realistic values the OpenAPI document shows as examples.
EXAMPLE_SPECIAL_DAY_ID = "01957a40-6b1c-7d2e-8f3a-4b5c6d7e8f90"
EXAMPLE_OVERRIDE_ID = "01957a41-7c2d-7e3f-9a4b-5c6d7e8f9a01"
EXAMPLE_WEEKDAY_ID = "01957a42-8d3e-7f40-ab5c-6d7e8f9a0b12"
EXAMPLE_TIMEZONE = "Europe/Madrid"

# How the assistant's card names a datum the models do not (its Spanish in this app's catalog), as the screens say it.
T_INTERVALS = gettext_noop("Opening intervals")
T_SPECIAL_DAY = gettext_noop("Special day")
T_OVERRIDE = gettext_noop("Override")
D_DIRECTION = "Sort direction: asc or desc."

# The assistant's card names the record a write acts on by these reads (base/assistant/cards.py ``REFERS``), run as whoever
# asks, never by its id: a special day by its name and a temporary change by its reason, as the screens' «Delete»
# dialog says them.
A_SPECIAL_DAY = names("schedule.special_day.get")
A_OVERRIDE = names("schedule.override.get", name=("reason",))
# Said by words (a name, a reason or a date), they are read as the write will find them, so the card names the one
# found («Navidad» when «the 25th of December» was said), never only the words; beside its id, neither read nor shown.
A_SPECIAL_DAY_SAID = names("schedule.special_day.find", by="special_day", as_said=True, unless=("id",))
A_OVERRIDE_SAID = names("schedule.override.find", by="override", name=("reason",), as_said=True, unless=("id",))
Name = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]
Search = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]
Reference = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)
]


class PageIn(Schema):
    model_config = ConfigDict(extra="forbid")

    limit: int = Field(
        50, ge=1, le=100, description="How many rows to return (1 to 100).", examples=[50]
    )
    offset: int = Field(
        0, ge=0, description="How many rows to skip, for the next pages.", examples=[0]
    )


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page, in the order asked for.")
    total: int = Field(description="Rows that match, over all pages.", examples=[12])
    limit: int = Field(description="The page size applied.", examples=[50])
    offset: int = Field(description="The rows skipped before this page.", examples=[0])


class NoParamsIn(Schema):
    model_config = ConfigDict(extra="forbid")


class DeletedOut(Schema):
    id: UUID = Field(description="The id of the record deleted.", examples=[EXAMPLE_SPECIAL_DAY_ID])


class ByIdIn(Schema):
    id: UUID = Field(
        description="The id of the record to read (the special day or the temporary change the operation names), "
        "as its list returns it.",
        examples=[EXAMPLE_SPECIAL_DAY_ID],
    )


def _not_before(field: str) -> Any:
    """A ``…_to`` / ``end_date`` field that may not come before ``field``."""

    def check(cls, value: dt.date | None, info: ValidationInfo) -> dt.date | None:
        start = info.data.get(field)
        if value is not None and start is not None and value < start:
            raise ValueError(str(RANGE_BACKWARDS))
        return value

    return classmethod(check)


def _in_calendar(day: dt.date | None) -> dt.date | None:
    """A day between ``MIN_DATE`` and ``MAX_DATE``, or ``ValueError`` (a 422 under the field)."""
    if day is not None and not MIN_DATE <= day <= MAX_DATE:
        raise ValueError(str(OUT_OF_CALENDAR))
    return day


def _out_of_calendar_text(text: str | None) -> bool:
    """A moment whose own date (as written) already lies out of ``MIN_DATE`` … ``MAX_DATE``."""
    try:
        return not MIN_DATE <= dt.date.fromisoformat((text or "").strip()[:10]) <= MAX_DATE
    except ValueError:
        return False
