"""Repeating appointments: their rule, a change from a date on, and the appointments they book."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, ValidationInfo, field_validator, model_validator

from apps.appointment.schemas.fields import (
    A_MEMBER,
    A_SERIES,
    D_DURATION,
    D_SERVICES,
    END_BEFORE_START,
    SAY_WHAT_TO_EDIT,
    T_SERIES,
    In,
    Minutes,
    Page,
    PageIn,
    StaffSaid,
    _text,
)
from apps.appointment.schemas.references import (
    SAY_WHICH_STAFF,
    CustomerOf,
    OptionalServices,
    Services,
    _named,
)
from base.attempt_key import AttemptIn
from base.weekdays import Weekday

Frequency = Literal["daily", "weekly", "biweekly", "monthly"]
RecurringSort = Literal[
    "customer_name",
    "-customer_name",
    "staff_name",
    "-staff_name",
    "start_date",
    "-start_date",
    "time",
    "-time",
]


class RecurringRule(In):
    start_date: dt.date = Field(description="From when it repeats (YYYY-MM-DD).")
    frequency: Frequency = Field(
        description="daily, weekly, biweekly (every two weeks) or monthly."
    )
    day_of_week: Weekday | None = Field(
        None, description="Weekly and biweekly: the weekday, Monday = 0; empty = the start date's."
    )
    time: dt.time = Field(
        description="The wall-clock time each appointment starts (HH:MM)."
    )
    duration_minutes: Minutes | None = Field(None, description=D_DURATION)
    end_date: dt.date | None = Field(
        None, description="Its last possible date (included); empty = no end."
    )
    max_occurrences: int | None = Field(
        None,
        ge=1,
        le=1000,
        description="How many appointments in all; empty = no limit.",
    )


class RecurringCreateIn(AttemptIn, RecurringRule, CustomerOf):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "customer": "Julia Gómez",
                    "services": [{"service": "Haircut"}],
                    "staff": "Ana",
                    "start_date": "2026-10-19",
                    "frequency": "biweekly",
                    "time": "10:00",
                    "end_date": "2027-03-29",
                },
            ],
        }
    )

    services: Services = Field(description=D_SERVICES)
    staff_id: UUID | None = Field(None, description="The professional's id.", json_schema_extra=A_MEMBER)
    staff: StaffSaid = Field(None, validate_default=True, description="The professional's name.")

    @field_validator("staff")
    @classmethod
    def _staff(cls, value, info: ValidationInfo):
        return _named(value, info, "staff_id", SAY_WHICH_STAFF)

    @field_validator("end_date")
    @classmethod
    def _end(cls, value, info: ValidationInfo):
        start = info.data.get("start_date")
        if value is not None and start is not None and value < start:
            raise ValueError(str(END_BEFORE_START))
        return value


#: A repeating appointment's id, named on the assistant's card as the series list titles one.
SeriesId = Annotated[
    UUID, Field(title=T_SERIES, description="The repeating appointment's id.", json_schema_extra=A_SERIES)
]


class RecurringRefIn(In):
    model_config = ConfigDict(json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]})

    id: SeriesId


class RecurringGetIn(RecurringRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01", "from_date": "2026-11-02"}]}
    )

    from_date: dt.date | None = Field(
        None,
        description="An edit would apply from this date: how many appointments it reaches.",
    )


class RecurringUpdateIn(In):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01",
                    "from_date": "2026-11-02",
                    "time": "11:30",
                    "staff": "Inés",
                },
            ],
        }
    )

    id: SeriesId
    from_date: dt.date = Field(
        title=gettext_noop("Applies from"),
        description="The occurrence from which the change applies (this and all following).",
    )
    moves_to: dt.date | None = Field(
        None,
        title=gettext_noop("Moves to"),
        description="The day that occurrence is taken to, when it changes day: the series repeats from it on.",
    )
    frequency: Frequency | None = Field(None, description="The new repetition.")
    day_of_week: Weekday | None = Field(None, description="The new weekday, Monday = 0.")
    time: dt.time | None = Field(None, description="The new time.")
    duration_minutes: Minutes | None = Field(None, description="The new length.")
    staff_id: UUID | None = Field(
        None, description="The professional who takes it over.", json_schema_extra=A_MEMBER
    )
    staff: StaffSaid = Field(None, description="The professional who takes it over, by name.")
    services: OptionalServices = Field(None, description="The new services.")
    end_date: dt.date | None = Field(None, description="The new last date.")
    max_occurrences: int | None = Field(
        None, ge=1, le=1000, description="The new number of appointments."
    )

    @model_validator(mode="after")
    def _something(self):
        if not (self.model_fields_set - {"id", "from_date"}):
            raise ValueError(str(SAY_WHAT_TO_EDIT))
        return self


class MaterializeIn(In):
    model_config = ConfigDict(json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]})

    id: SeriesId
    from_date: dt.date | None = Field(
        None,
        title=gettext_noop("Book from"),
        description="Book from this date (the next_from of a previous run).",
    )
    to_date: dt.date | None = Field(
        None,
        title=gettext_noop("Book up to"),
        description="Book up to this date (the to of a previous run).",
    )


class RecurringListIn(PageIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"search": "Julia", "is_active": True}]})

    search: _text(100) = Field(
        "",
        description="Text in the customer's, a service's or the professional's name.",
    )
    is_active: bool | None = Field(
        None, description="Only the active (true) or the paused (false) ones."
    )
    frequency: Frequency | None = Field(None, description="Only this repetition.")
    staff_id: UUID | None = Field(None, description="Only this professional's.")
    sort: RecurringSort = Field("customer_name", description="Order.")


class RecurringLineOut(Schema):
    service_id: UUID = Field(description="The service's id.")
    name: str = Field(description="The service's name.")


class RecurringOut(Schema):
    id: UUID = Field(description="The repeating appointment's id.")
    customer_id: UUID = Field(description="The customer's card id (Customers).")
    customer_name: str = Field(description="The customer's name.")
    staff_id: UUID | None = Field(description="The professional's id; empty = nobody yet.")
    staff_name: str = Field(description="Empty while it has no professional.")
    services: list[RecurringLineOut] = Field(description="Its services, in order.")
    service_names: str = Field(description="Its services, by name.")
    frequency: Frequency = Field(description="daily, weekly, biweekly (every two weeks) or monthly.")
    day_of_week: Weekday | None = Field(
        description="The weekday it falls on, Monday = 0; empty when it is not weekly nor biweekly."
    )
    time: dt.time = Field(description="The time each appointment starts, at the business's time.")
    duration_minutes: int = Field(description="How many minutes each appointment lasts.")
    start_date: dt.date = Field(description="From when it repeats.")
    end_date: dt.date | None = Field(description="Its last possible date (included); empty = no end.")
    max_occurrences: int | None = Field(description="How many appointments in all; empty = no limit.")
    ends: str = Field(description="When it ends, in the reader's words («After 6 appointments», its last day, «No end»).")
    is_active: bool = Field(description="Whether it books new dates; false = paused.")
    split_from_id: UUID | None = Field(
        description="The repeating appointment it came from, when one was changed from a date on."
    )
    created_at: dt.datetime = Field(description="When it was created.")


class RecurringDetailOut(RecurringOut):
    next_date: dt.date | None = Field(
        description="Its next date from today; empty when it has none left."
    )
    upcoming: int = Field(
        description="Booked appointments an edit from the date asked on (today by default) would change."
    )
    charged: int = Field(description="Appointments from that date on an edit leaves alone because they are charged.")
    open_check: int = Field(description="The same, because their check is open at the till.")
    started: int = Field(description="The same, because they are in progress or completed.")
    label: str = Field(
        description="How a person names it, as the series list titles one: its customer and how it repeats."
    )


class RecurringPage(Page[RecurringOut]):
    pass


class SkippedOut(Schema):
    occurrence_date: dt.date = Field(description="The date that was not booked.")
    code: str = Field(description="The reason, as a code.")
    message: str = Field(description="The reason, in the person's language.")


class MaterializeOut(Schema):
    recurring: RecurringOut = Field(description="The repeating appointment.")
    booked: int = Field(description="How many appointments this run booked.")
    first_booked: dt.date | None = Field(description="The first date this run booked; empty when it booked none.")
    last_booked: dt.date | None = Field(description="The last date this run booked; empty when it booked none.")
    already_booked: int = Field(description="How many dates of the window were booked before.")
    skipped: list[SkippedOut] = Field(description="The dates that did not fit, each with its reason.")
    next_from: dt.date | None = Field(
        description="Run again from this date to book the rest of the window."
    )
    to: dt.date = Field(
        description="The last date of the booking window, up to which this run looked: not the series' last date nor "
        "the last one booked (last_booked)."
    )
    upcoming_date: dt.date | None = Field(
        description="Nothing to book yet: the series' next date beyond the window."
    )


class RecurringUpdatedOut(Schema):
    recurring: RecurringOut = Field(
        description="The series from the date on (a new one when it was split)."
    )
    moved: int = Field(description="How many booked appointments moved.")
    cancelled: int = Field(
        description="Appointments that no longer fall on the pattern."
    )
    locked: int = Field(
        description="Appointments left alone in all: charged, with their check open, in progress or completed."
    )
    charged: int = Field(description="Of those left alone, how many are charged.")
    open_check: int = Field(description="Of those left alone, how many have their check open at the till.")
    started: int = Field(description="Of those left alone, how many are in progress or completed.")
    skipped: list[SkippedOut] = Field(
        description="Appointments that did not fit and keep their time."
    )
    booked: int = Field(description="New dates booked.")
    not_booked: list[SkippedOut] = Field(
        description="New dates that could not be booked, with the reason."
    )
    next_from: dt.date | None = Field(
        description="New dates are left to book from this one on: one run books at most 50."
    )


class RecurringDeletedOut(Schema):
    id: UUID = Field(description="The repeating appointment's id.")
