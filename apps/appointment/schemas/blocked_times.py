"""The periods nobody books: a holiday, a break, one professional's leave."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _, gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, ValidationInfo, field_validator, model_validator

from apps.appointment.schemas.agenda import DateRange
from apps.appointment.schemas.fields import (
    A_BLOCK,
    A_MEMBER,
    D_START,
    END_BEFORE_START,
    T_BLOCK,
    In,
    Page,
    Reason,
    StaffSaid,
    _text,
)
from apps.appointment.schemas.series import Frequency
from base.attempt_key import AttemptIn

BlockType = Literal["holiday", "vacation", "break", "lunch", "meeting", "maintenance", "other"]

REPEAT_TOO_EARLY = _("A block cannot stop repeating before its first day")
FOLLOWS_TOO_EARLY = _("This change starts before the date chosen: it would also change earlier blocks")
REPEAT_ONLY_FOLLOWING = _("A repetition can only be changed from a date on")
SCOPE = "Applies to"
REPEATS = "Repeats"


class BlockedTimeRefIn(In):
    id: UUID = Field(title=T_BLOCK, description="The blocked period's id.", json_schema_extra=A_BLOCK)


class BlockedTimeRepeatIn(In):
    frequency: Frequency = Field(description="How often it repeats.")
    until: dt.date = Field(title=gettext_noop("Until"), description="Its last day (included).")


class BlockedTimeCreateIn(AttemptIn, In):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "title": "Team meeting",
                    "block_type": "meeting",
                    "start": "2026-10-19T14:00",
                    "end": "2026-10-19T15:00",
                    "repeat": {"frequency": "weekly", "until": "2026-12-14"},
                },
            ],
        }
    )

    title: _text(200, 1) = Field(description="What it is (e.g. Training, Holiday).")
    block_type: BlockType = Field(
        "other",
        description="What it is: break, lunch, meeting, maintenance or other (holiday and vacation are kept for the "
        "assistant).",

    )
    start: dt.datetime = Field(description=D_START)
    end: dt.datetime = Field(description="When it ends (a whole day: its last day).")
    all_day: bool = Field(
        False, description="True: whole days, from the start's day to the end's day."
    )
    staff_id: UUID | None = Field(
        None, description="Only this professional; empty = the whole business.", json_schema_extra=A_MEMBER
    )
    staff: StaffSaid = Field(None, description="Only this professional, by name.")
    reason: Reason = Field("", description="Why (optional).")
    repeat: BlockedTimeRepeatIn | None = Field(
        None, title=REPEATS, description="Its repetition: without it, the block is one."
    )

    @model_validator(mode="after")
    def _order(self):
        if self.end < self.start or (not self.all_day and self.end == self.start):
            raise ValueError(str(END_BEFORE_START))
        return self

    @field_validator("end")
    @classmethod
    def _end(cls, value, info: ValidationInfo):
        start = info.data.get("start")
        if start is not None and value < start:
            raise ValueError(str(END_BEFORE_START))
        return value


class BlockedTimeUpdateIn(BlockedTimeRefIn):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01", "start": "2026-10-19T14:30", "end": "2026-10-19T15:30"},
            ],
        }
    )

    title: _text(200, 1) | None = Field(None, description="The new title (e.g. Training, Holiday).")
    block_type: BlockType | None = Field(
        None, description="The new type: break, lunch, meeting, maintenance, holiday, vacation or other."
    )
    start: dt.datetime | None = Field(None, description=D_START)
    end: dt.datetime | None = Field(None, description="When it ends (a whole day: its last day).")
    all_day: bool | None = Field(None, description="True: whole days, from the start's day to the end's day.")
    staff_id: UUID | None = Field(
        None, description="Only this professional; empty = the whole business.", json_schema_extra=A_MEMBER
    )
    staff: StaffSaid = Field(None, description="Only this professional, by name.")
    reason: Reason | None = Field(None, description="Why (optional).")
    scope: Literal["one", "following"] = Field(
        "one", title=SCOPE, description="One date only, or that one and all that follow it in its repetition."
    )
    repeat: BlockedTimeRepeatIn | None = Field(
        None, title=REPEATS, description="The repetition from that date on: only with the scope «following»."
    )

    @model_validator(mode="after")
    def _order(self):
        if self.scope != "following" and self.repeat is not None:
            raise ValueError(str(REPEAT_ONLY_FOLLOWING))
        # Both sent: what is not, the block keeps, and the service checks it.
        if self.start is None or self.end is None:
            return self
        all_day = self.all_day if self.all_day is not None else False
        if self.end < self.start or (not all_day and self.end == self.start):
            raise ValueError(str(END_BEFORE_START))
        return self



class BlockedTimeDeleteIn(BlockedTimeRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01", "scope": "following"}]}
    )

    scope: Literal["one", "following"] = Field(
        "one", title=SCOPE, description="One date only, or that one and all that follow it in its repetition."
    )


class BlockedTimeListIn(DateRange):
    model_config = ConfigDict(json_schema_extra={"examples": [{"date_from": "2026-10-19", "date_to": "2026-10-25"}]})

    limit: int = Field(100, ge=1, le=100, description="How many rows (1 to 100).")
    offset: int = Field(0, ge=0, description="How many rows to skip.")
    staff_id: UUID | None = Field(
        None, description="This professional's blocks and the whole business's."
    )


class BlockedTimeRepeatOut(Schema):
    frequency: Frequency = Field(description="daily, weekly, biweekly (every two weeks) or monthly.")
    until: dt.date = Field(description="Its last day (included).")


class BlockedTimeOut(Schema):
    id: UUID = Field(description="The blocked period's id.")
    title: str = Field(description="What it is (e.g. Training, Holiday).")
    block_type: BlockType = Field(
        description="Its type: break, lunch, meeting, maintenance, holiday, vacation or other."
    )
    start: dt.datetime = Field(description="When it starts, at the business's time.")
    end: dt.datetime = Field(description="When it ends, at the business's time.")
    all_day: bool = Field(description="Whether it takes whole days.")
    staff_id: UUID | None = Field(description="The professional it blocks; empty = the whole business.")
    staff_name: str = Field(description="The professional's name; empty = the whole business.")
    reason: str = Field(description="Why, if said.")
    series_id: UUID | None = Field(None, description="Its repetition; empty when the block is one.")
    repeat: BlockedTimeRepeatOut | None = Field(None, description="How it repeats; empty when the block is one.")


class BlockedTimeNamedOut(BlockedTimeOut):
    label: str = Field(
        description="How a person names it: its title, its day, its hour (none for a whole day) and its professional."
    )


class BlockedTimePage(Page[BlockedTimeOut]):
    pass
