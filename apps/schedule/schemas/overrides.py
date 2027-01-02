"""Temporary changes: one, how one is named and the list of them."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, ValidationInfo, field_validator

from apps.schedule.engine import MAX_INTERVALS
from apps.schedule.schemas.fields import (
    A_OVERRIDE,
    A_OVERRIDE_SAID,
    D_DIRECTION,
    D_INTERVALS,
    D_IS_CLOSED,
    D_SEARCH,
    D_SORT,
    EXAMPLE_OVERRIDE_ID,
    T_INTERVALS,
    T_OVERRIDE,
    Direction,
    Name,
    Page,
    PageIn,
    Reference,
    Search,
    _not_before,
)
from apps.schedule.schemas.intervals import IntervalIn, IntervalOut, _CheckedIntervals, _intervals_field

WHICH_OVERRIDE = _(
    "Say which temporary change: its id, its reason or a date it covers."
)
D_OVERRIDE_ID = (
    "The id of the temporary change; or say it by reason or date in override."
)
D_OVERRIDE_REF = "The temporary change by its reason (Summer hours) or a date it covers (YYYY-MM-DD), when the id is not given."


class OverrideOut(Schema):
    id: UUID = Field(description="The id of the temporary change.", examples=[EXAMPLE_OVERRIDE_ID])
    start_date: dt.date = Field(description="First day it applies, YYYY-MM-DD (included).", examples=["2027-08-01"])
    end_date: dt.date = Field(description="Last day it applies, YYYY-MM-DD (included).", examples=["2027-08-15"])
    reason: str = Field(description="Why, as the business wrote it.", examples=["Summer holidays"])
    is_closed: bool = Field(
        description="True: closed every day of the range. False: open in its intervals every day.", examples=[True]
    )
    intervals: list[IntervalOut] = Field(
        description="The opening intervals of each day of the range, sorted by opening time; empty when closed."
    )


OverridePage = Page[OverrideOut]


class OverrideIn(_CheckedIntervals, Schema):
    model_config = ConfigDict(extra="forbid")

    start_date: dt.date = Field(
        description="First day it applies, YYYY-MM-DD (included).", examples=["2027-07-01"]
    )
    end_date: dt.date = Field(
        description="Last day it applies, YYYY-MM-DD (included); the same date for one day.", examples=["2027-08-31"]
    )
    reason: Name = Field(description="Why (Holidays, Summer hours, Works).", examples=["Summer hours"])
    is_closed: bool = Field(True, description=D_IS_CLOSED + " Closed by default.", examples=[False])
    intervals: list[IntervalIn] = _intervals_field()

    _end_date = field_validator("end_date")(_not_before("start_date"))


# A temporary change by its id, or by its reason or a date it covers: what finds it (``queries/said.py``) takes it as
# its writes do.
class OverrideSaidIn(Schema):
    model_config = ConfigDict(extra="forbid")

    id: UUID | None = Field(None, description=D_OVERRIDE_ID, examples=[EXAMPLE_OVERRIDE_ID])
    override: Reference | None = Field(
        None, validate_default=True, description=D_OVERRIDE_REF, examples=["Summer hours", "2027-08-10"]
    )

    @field_validator("override")
    @classmethod
    def _named(cls, value: str | None, info: ValidationInfo) -> str | None:
        if value is None and "id" in info.data and info.data["id"] is None:
            raise ValueError(str(WHICH_OVERRIDE))
        return value


class OverrideRefIn(OverrideSaidIn):
    id: UUID | None = Field(
        None, title=T_OVERRIDE, description=D_OVERRIDE_ID, json_schema_extra=A_OVERRIDE, examples=[EXAMPLE_OVERRIDE_ID]
    )
    override: Reference | None = Field(
        None,
        validate_default=True,
        description=D_OVERRIDE_REF,
        json_schema_extra={"name_of": "id", **A_OVERRIDE_SAID},
        examples=["Summer hours", "2027-08-10"],
    )


class OverridePatchIn(OverrideRefIn):
    """Only what is sent changes; sent intervals replace them all."""

    start_date: dt.date | None = Field(
        None, description="The new first day, YYYY-MM-DD.", examples=["2027-08-03"]
    )
    end_date: dt.date | None = Field(
        None, description="The new last day, YYYY-MM-DD; not before the first.", examples=["2027-08-20"]
    )
    reason: Name | None = Field(None, description="The new reason.", examples=["Summer holidays"])
    is_closed: bool | None = Field(
        None, description=D_IS_CLOSED + " Sending intervals without it opens a closed change.", examples=[False]
    )
    intervals: list[IntervalIn] | None = Field(
        None,
        max_length=MAX_INTERVALS,
        title=T_INTERVALS,
        description=D_INTERVALS + " They replace all the ones it had.",
        examples=[[{"open_time": "08:00", "close_time": "15:00"}]],
    )


class OverrideListIn(PageIn):
    search: Search | None = Field(None, description=D_SEARCH + " Reason.", examples=["summer"])
    start_from: dt.date | None = Field(
        None, description="Only the changes starting on or after this date, YYYY-MM-DD.", examples=["2027-06-01"]
    )
    start_to: dt.date | None = Field(
        None, description="Only the changes starting on or before this date, YYYY-MM-DD.", examples=["2027-09-30"]
    )
    end_from: dt.date | None = Field(
        None,
        description="Only the changes ending on or after this date, YYYY-MM-DD (today: the ones not over yet).",
        examples=["2027-03-06"],
    )
    end_to: dt.date | None = Field(
        None, description="Only the changes ending on or before this date, YYYY-MM-DD.", examples=["2027-12-31"]
    )
    reason: Search | None = Field(
        None, description="Only the changes whose reason contains this.", examples=["Works"]
    )
    is_closed: bool | None = Field(
        None, description="True: only the closed ones; false: only the open ones.", examples=[True]
    )
    sort: Literal["start_date", "end_date", "reason", "is_closed", "id"] = Field(
        "start_date", description=D_SORT, examples=["start_date"]
    )
    dir: Direction = Field("asc", description=D_DIRECTION, examples=["asc"])

    _start_to = field_validator("start_to")(_not_before("start_from"))
    _end_to = field_validator("end_to")(_not_before("end_from"))
