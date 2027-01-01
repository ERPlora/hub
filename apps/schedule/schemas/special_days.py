"""Special days: one, a bulk of them, how one is named and the list of them."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, ValidationInfo, field_validator

from apps.schedule.engine import MAX_INTERVALS
from apps.schedule.schemas.fields import (
    A_SPECIAL_DAY,
    A_SPECIAL_DAY_SAID,
    D_DIRECTION,
    D_INTERVALS,
    D_IS_CLOSED,
    D_SEARCH,
    D_SORT,
    EXAMPLE_SPECIAL_DAY_ID,
    T_INTERVALS,
    T_SPECIAL_DAY,
    Direction,
    Name,
    Page,
    PageIn,
    Reference,
    Search,
    _not_before,
)
from apps.schedule.schemas.intervals import (
    EXAMPLE_SPLIT_SHIFT,
    IntervalIn,
    IntervalOut,
    _CheckedIntervals,
    _intervals_field,
)
from base.schemas.assistant import IN_OWN_WORDS

WHICH_SPECIAL_DAY = _("Say which special day: its id, its name or its date.")
MAX_BULK = 366
#: Intervals a day of the bulk may carry before the whole list is refused (the cap of a day is 12).
MAX_BULK_INTERVALS = 100
D_SPECIAL_DAY_ID = (
    "The id of the special day; or say it by name or date in special_day."
)
D_SPECIAL_DAY_REF = "The special day by its name (Christmas) or its date (YYYY-MM-DD), when the id is not given."
Notes = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]


class SpecialDayOut(Schema):
    id: UUID = Field(description="The id of the special day.", examples=[EXAMPLE_SPECIAL_DAY_ID])
    date: dt.date = Field(
        description="Its date, YYYY-MM-DD; a yearly one also rules that day and month of every other year.",
        examples=["2027-12-25"],
    )
    name: str = Field(description="Its name, as the business wrote it.", examples=["Christmas"])
    is_closed: bool = Field(description="True: closed all day. False: open in its intervals.", examples=[True])
    recurring_yearly: bool = Field(
        description="True: it repeats on the same day and month every year.", examples=[True]
    )
    notes: str = Field(description="Its notes; empty when there are none.", examples=[""])
    intervals: list[IntervalOut] = Field(
        description="The opening intervals, sorted by opening time; empty when closed."
    )


SpecialDayPage = Page[SpecialDayOut]


class SpecialDayFields(Schema):
    """A special day as the bulk takes it: the rules of its intervals are checked day by day."""

    model_config = ConfigDict(extra="forbid")

    date: dt.date = Field(description="The date, YYYY-MM-DD (a real calendar date).", examples=["2027-12-31"])
    name: Name = Field(
        description="Its name (Christmas, Local holiday).", json_schema_extra=IN_OWN_WORDS, examples=["New Year's Eve"]
    )
    is_closed: bool = Field(True, description=D_IS_CLOSED + " Closed by default.", examples=[False])
    # The bulk checks the 12-interval cap day by day (a day over it is skipped, `invalid_hours`); this
    # bound only stops an absurd payload, refused whole.
    intervals: list[IntervalIn] = Field(
        title=gettext_noop("Opening hours"),
        default_factory=list,
        max_length=MAX_BULK_INTERVALS,
        description=D_INTERVALS,
        examples=[[{"open_time": "10:00", "close_time": "18:00"}]],
    )
    recurring_yearly: bool = Field(
        False,
        description="True: it repeats on the same day and month every year (also the years before).",
        examples=[True],
    )
    notes: Notes = Field("", description="Optional notes, up to 1000 characters.", examples=["Early closing"])


class SpecialDayIn(_CheckedIntervals, SpecialDayFields):
    intervals: list[IntervalIn] = _intervals_field()


# A special day by its id, or by its name or its date: what finds it (``queries/said.py``) takes it as its writes do.
class SpecialDaySaidIn(Schema):
    model_config = ConfigDict(extra="forbid")

    id: UUID | None = Field(None, description=D_SPECIAL_DAY_ID, examples=[EXAMPLE_SPECIAL_DAY_ID])
    special_day: Reference | None = Field(
        None, validate_default=True, description=D_SPECIAL_DAY_REF, examples=["Christmas", "2027-12-25"]
    )

    @field_validator("special_day")
    @classmethod
    def _named(cls, value: str | None, info: ValidationInfo) -> str | None:
        if value is None and "id" in info.data and info.data["id"] is None:
            raise ValueError(str(WHICH_SPECIAL_DAY))
        return value


class SpecialDayRefIn(SpecialDaySaidIn):
    id: UUID | None = Field(
        None,
        title=T_SPECIAL_DAY,
        description=D_SPECIAL_DAY_ID,
        json_schema_extra=A_SPECIAL_DAY,
        examples=[EXAMPLE_SPECIAL_DAY_ID],
    )
    special_day: Reference | None = Field(
        None, validate_default=True, description=D_SPECIAL_DAY_REF,
        json_schema_extra={"name_of": "id", **A_SPECIAL_DAY_SAID},
        examples=["Christmas", "2027-12-25"],
    )


class SpecialDayPatchIn(SpecialDayRefIn):
    """Only what is sent changes; sent intervals replace them all."""

    date: dt.date | None = Field(None, description="The new date, YYYY-MM-DD.", examples=["2027-12-26"])
    name: Name | None = Field(None, description="The new name.", examples=["Boxing Day"])
    is_closed: bool | None = Field(
        None, description=D_IS_CLOSED + " Sending intervals without it opens a closed day.", examples=[False]
    )
    intervals: list[IntervalIn] | None = Field(
        None,
        max_length=MAX_INTERVALS,
        title=T_INTERVALS,
        description=D_INTERVALS + " They replace all the ones it had.",
        examples=[EXAMPLE_SPLIT_SHIFT],
    )
    recurring_yearly: bool | None = Field(
        None, description="True: it repeats on the same day and month every year.", examples=[True]
    )
    notes: Notes | None = Field(
        None, description="The new notes; empty text clears them.", examples=["Open for brunch only"]
    )


class BulkSpecialDayIn(Schema):
    model_config = ConfigDict(extra="forbid")

    special_days: list[SpecialDayFields] = Field(
        min_length=1,
        max_length=MAX_BULK,
        title=gettext_noop("Special days"),
        description="The special days to create, 1 to 366, each as schedule.special_day.create takes one.",
        examples=[
            [
                {"date": "2027-01-01", "name": "New Year's Day"},
                {"date": "2027-01-06", "name": "Epiphany", "recurring_yearly": True},
                {
                    "date": "2027-12-31",
                    "name": "New Year's Eve",
                    "is_closed": False,
                    "intervals": [{"open_time": "10:00", "close_time": "18:00"}],
                },
            ]
        ],
    )


class BulkSkippedOut(Schema):
    index: int = Field(description="Position of the day in the list sent, from 0.", examples=[2])
    date: dt.date = Field(description="The date of the day skipped, YYYY-MM-DD.", examples=["2027-12-25"])
    code: Literal["already_exists", "invalid_hours"] = Field(
        description="Why it was skipped: already_exists (another special day has that date) or invalid_hours "
        "(its intervals break a rule: an open day without intervals, overlapping or empty ones, more than 12).",
        examples=["already_exists"],
    )
    message: str = Field(
        description="The reason, in the reader's language.", examples=["There is already a special day on that date."]
    )


class BulkCreatedOut(Schema):
    created: list[UUID] = Field(
        description="The ids of the special days created, in the order sent.", examples=[[EXAMPLE_SPECIAL_DAY_ID]]
    )
    skipped: list[BulkSkippedOut] = Field(
        description="The days that were not created, with their reason."
    )


class SpecialDayListIn(PageIn):
    search: Search | None = Field(None, description=D_SEARCH + " Name or notes.", examples=["Christmas"])
    date_from: dt.date | None = Field(
        None,
        description="Only the special days on or after this date, YYYY-MM-DD (the stored date, also for yearly ones).",
        examples=["2027-01-01"],
    )
    date_to: dt.date | None = Field(
        None, description="Only the special days on or before this date, YYYY-MM-DD.", examples=["2027-12-31"]
    )
    name: Search | None = Field(
        None, description="Only the special days whose name contains this.", examples=["holiday"]
    )
    is_closed: bool | None = Field(
        None, description="True: only the closed ones; false: only the open ones.", examples=[True]
    )
    recurring_yearly: bool | None = Field(
        None, description="True: only the yearly ones; false: only the one-off ones.", examples=[True]
    )
    sort: Literal["date", "name", "is_closed", "recurring_yearly", "id"] = Field(
        "date", description=D_SORT, examples=["date"]
    )
    dir: Direction = Field("asc", description=D_DIRECTION, examples=["asc"])

    _date_to = field_validator("date_to")(_not_before("date_from"))
