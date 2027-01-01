"""The hours of a range of days, for the appointment book."""

import datetime as dt
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, ValidationInfo, field_validator

from apps.schedule.schemas.fields import (
    D_TIMEZONE,
    EXAMPLE_SPECIAL_DAY_ID,
    EXAMPLE_TIMEZONE,
    RANGE_BACKWARDS,
    Source,
    _in_calendar,
)
from apps.schedule.schemas.intervals import IntervalOut

RANGE_TOO_LONG = _("At most 366 days at once.")
MAX_RANGE_DAYS = 366


class HoursRangeIn(Schema):
    model_config = ConfigDict(extra="forbid")

    date_from: dt.date = Field(
        description="First day, YYYY-MM-DD, on the business's calendar (between 1900 and 2200).",
        examples=["2027-12-01"],
    )
    date_to: dt.date | None = Field(
        None,
        validate_default=True,
        description="Last day, YYYY-MM-DD (included), at most 365 days after the first; empty = the first day alone.",
        examples=["2027-12-15"],
    )

    @field_validator("date_from")
    @classmethod
    def _from_in_calendar(cls, value: dt.date) -> dt.date:
        return _in_calendar(value)

    @field_validator("date_to")
    @classmethod
    def _range(cls, value: dt.date | None, info: ValidationInfo) -> dt.date | None:
        _in_calendar(value)
        start = info.data.get("date_from")
        if start is None:
            return value
        end = value or start
        if end < start:
            raise ValueError(str(RANGE_BACKWARDS))
        if (end - start).days >= MAX_RANGE_DAYS:
            raise ValueError(str(RANGE_TOO_LONG))
        return end


class SpanOut(Schema):
    start: dt.datetime = Field(
        description="Opening, the business's wall-clock date and time, without offset.",
        examples=["2027-12-24T10:00:00"],
    )
    end: dt.datetime = Field(
        description="Closing (excluded), without offset; the next day when it crosses midnight.",
        examples=["2027-12-24T14:00:00"],
    )


class DayHoursOut(Schema):
    date: dt.date = Field(description="The day, YYYY-MM-DD, on the business's calendar.", examples=["2027-12-24"])
    source: Source = Field(
        description="Which rule governs the day: special_day, override (a temporary change), weekly (the usual week) "
        "or none (nothing configured: closed).",
        examples=["special_day"],
    )
    rule_id: UUID | None = Field(
        description="The id of the special day, temporary change or weekday row that governs the day; null with none.",
        examples=[EXAMPLE_SPECIAL_DAY_ID],
    )
    name: str = Field(
        description="The special day's name or the change's reason; empty for the week.", examples=["Christmas Eve"]
    )
    is_closed: bool = Field(description="True: closed all day.", examples=[False])
    intervals: list[IntervalOut] = Field(
        description="The day's opening intervals under its rule, sorted by opening time; empty when closed."
    )
    spans: list[SpanOut] = Field(
        description="The intervals as wall-clock date and time; a booking fits inside one."
    )


class HoursRangeOut(Schema):
    timezone: str = Field(description=D_TIMEZONE, examples=[EXAMPLE_TIMEZONE])
    days: list[DayHoursOut] = Field(description="One entry per day of the range, in date order.")
