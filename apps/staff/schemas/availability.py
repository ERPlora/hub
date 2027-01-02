"""Schemas of a staff member's availability, day by day: their shifts and the approved absences."""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema
from pydantic import ValidationInfo, field_validator

from apps.staff.schemas.fields import (
    D_LOCAL_TIME,
    D_RECORD_ID,
    END_BEFORE_START,
    EXAMPLE_MEMBER_ID,
    EXAMPLE_SCHEDULE_ID,
    MAX_AVAILABILITY_DAYS,
    RANGE_TOO_LONG,
    MemberOfIn,
)


class AvailabilityIn(MemberOfIn):
    date_from: dt.date = Field(
        description="First day (YYYY-MM-DD), in the business's calendar.", examples=["2026-03-16"]
    )
    date_to: dt.date = Field(
        description="Last day (YYYY-MM-DD); at most 731 days after the first.", examples=["2026-03-22"]
    )

    @field_validator("date_to")
    @classmethod
    def _range(cls, value: dt.date, info: ValidationInfo) -> dt.date:
        start = info.data.get("date_from")
        if start is not None:
            if value < start:
                raise ValueError(str(END_BEFORE_START))
            if (value - start).days >= MAX_AVAILABILITY_DAYS:
                raise ValueError(str(RANGE_TOO_LONG))
        return value


class IntervalOut(Schema):
    start: dt.time = Field(description="Start of the stretch" + D_LOCAL_TIME, examples=["09:00:00"])
    end: dt.time = Field(description="End of the stretch" + D_LOCAL_TIME, examples=["14:00:00"])


class AbsenceOut(Schema):
    """An approved absence covering the day, without its type or reason."""

    is_full_day: bool = Field(description="true: the absence takes the whole day.", examples=[False])
    start_time: dt.time | None = Field(
        description="From what time a part-day absence runs" + D_LOCAL_TIME + " Null for a whole day.", examples=["16:00:00"]
    )
    end_time: dt.time | None = Field(
        description="Until what time a part-day absence runs" + D_LOCAL_TIME + " Null for a whole day.", examples=["20:00:00"]
    )


class AvailabilityDayOut(Schema):
    date: dt.date = Field(description="The day (YYYY-MM-DD), in the business's calendar.", examples=["2026-03-16"])
    schedule_id: UUID | None = Field(
        description="The schedule that governs the day; null = none (do not refuse on shifts).",
        examples=[EXAMPLE_SCHEDULE_ID],
    )
    shifts: list[IntervalOut] = Field(
        description="The working stretches of the day, split by the break."
    )
    time_off: list[AbsenceOut] = Field(
        description="Approved absences covering the day."
    )
    available: list[IntervalOut] = Field(
        description="The shifts minus the approved absences."
    )


class AvailabilityOut(Schema):
    member_id: UUID = Field(description=D_RECORD_ID, examples=[EXAMPLE_MEMBER_ID])
    days: list[AvailabilityDayOut] = Field(description="One entry per day of the range, in order.")
