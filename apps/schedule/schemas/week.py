"""The week: its seven days, a day of the week by its number or by its name, and several days saved at once."""

import unicodedata
from typing import Annotated, Any
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, BeforeValidator, ConfigDict

from apps.schedule.schemas.fields import D_IS_CLOSED, D_TIMEZONE, EXAMPLE_TIMEZONE, EXAMPLE_WEEKDAY_ID
from apps.schedule.schemas.intervals import (
    EXAMPLE_SPLIT_SHIFT,
    IntervalIn,
    IntervalOut,
    _CheckedIntervals,
    _intervals_field,
)
from base import weekdays

_WEEKDAY_NAMES = {
    0: ("monday", "mon", "lunes", "lun"),
    1: ("tuesday", "tue", "martes", "mar"),
    2: ("wednesday", "wed", "miercoles", "mie"),
    3: ("thursday", "thu", "jueves", "jue"),
    4: ("friday", "fri", "viernes", "vie"),
    5: ("saturday", "sat", "sabado", "sab"),
    6: ("sunday", "sun", "domingo", "dom"),
}
_BY_NAME = {name: weekday for weekday, names in _WEEKDAY_NAMES.items() for name in names}


def _plain(text: str) -> str:
    """Lowercase, without accents or spaces at the ends («Miércoles» → «miercoles»)."""
    decomposed = unicodedata.normalize("NFKD", text.strip().lower())
    return "".join(char for char in decomposed if not unicodedata.combining(char))


_ARTICLES = ("el ", "the ")


def _weekday(value: Any) -> Any:
    """A name of the week («lunes», «Monday»), also as spoken: «el lunes», «the Monday»."""
    if not isinstance(value, str):
        return value
    name = _plain(value)
    for article in _ARTICLES:
        name = name.removeprefix(article)
    return _BY_NAME.get(name.strip(), value)


Weekday = Annotated[weekdays.Weekday, BeforeValidator(_weekday)]


class WeekDayOut(Schema):
    weekday: weekdays.Weekday = Field(description="0 = Monday … 6 = Sunday.", examples=[0])
    name: str = Field(description="The day's name in the reader's language.", examples=["Monday"])
    id: UUID | None = Field(
        description="The id of the weekday's row; null when the day is not set.",
        examples=[EXAMPLE_WEEKDAY_ID],
    )
    is_set: bool = Field(
        description="False: nothing configured for that day (not open, not closed).", examples=[True]
    )
    is_closed: bool = Field(description="True: closed all day. False: open in its intervals.", examples=[False])
    intervals: list[IntervalOut] = Field(
        description="The opening intervals, sorted by opening time; empty when closed or not set."
    )


class WeekOut(Schema):
    week_starts_on: weekdays.IsoWeekday = Field(
        description="1 = Monday … 7 = Sunday: the order of days.", examples=[1]
    )
    confirmed: bool = Field(
        description="False while the week is the default one nobody has saved or confirmed.", examples=[True]
    )
    timezone: str = Field(description=D_TIMEZONE, examples=[EXAMPLE_TIMEZONE])
    days: list[WeekDayOut] = Field(
        description="The seven days, from the one the week starts on."
    )


class SetDayIn(_CheckedIntervals, Schema):
    model_config = ConfigDict(extra="forbid")

    weekday: Weekday = Field(
        description="The day of the week: 0 = Monday … 6 = Sunday, or its name (monday, lunes).", examples=[5]
    )
    is_closed: bool = Field(False, description=D_IS_CLOSED, examples=[False])
    intervals: list[IntervalIn] = _intervals_field()


WEEKDAY_REPEATED = _("Each weekday can appear only once.")
#: How the assistant's card names the days saved at once, as the hours of a person's week are named.
T_WEEK = gettext_noop("Week")


def _each_day_once(days: list[SetDayIn]) -> list[SetDayIn]:
    if len({day.weekday for day in days}) != len(days):
        raise ValueError(str(WEEKDAY_REPEATED))
    return days


class SetDaysIn(Schema):
    model_config = ConfigDict(extra="forbid")

    days: Annotated[list[SetDayIn], AfterValidator(_each_day_once)] = Field(
        min_length=1,
        max_length=7,
        title=T_WEEK,
        description="The days of the usual week to set, each once, with its hours as for one day; the days not sent "
        "keep theirs.",
        examples=[
            [
                {"weekday": 0, "is_closed": True},
                {"weekday": 1, "is_closed": False, "intervals": EXAMPLE_SPLIT_SHIFT},
                {"weekday": 5, "is_closed": False, "intervals": [{"open_time": "09:00", "close_time": "14:00"}]},
            ]
        ],
    )
