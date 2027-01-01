"""One appointment: how it is named and how it reads back, its history, a customer's visits and what the team is told
of it."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, ValidationInfo, field_validator

from apps.appointment.schemas.fields import AN_APPOINTMENT, NUMBER_SAID, T_APPOINTMENT, In, Page, SeriesState, Source, Status, _text
from apps.appointment.schemas.references import CustomerOf, ServiceRefIn, _named
from apps.customer.schemas.contact import EMAIL, PHONE
from base.who_acted import says_platform

SAY_WHICH_APPOINTMENT = _("Say which appointment: its id, or its number.")

HistoryAction = Literal[
    "created",
    "confirmed",
    "started",
    "completed",
    "cancelled",
    "no_show",
    "rescheduled",
    "staff_changed",
    "service_changed",
    "unassigned",
    "charged",
    "uncharged",
    "deleted",
    "restored",
]


class AppointmentRefIn(In):
    model_config = ConfigDict(json_schema_extra={"examples": [{"number": "APT-20261019-0004"}]})

    id: UUID | None = Field(
        None, title=T_APPOINTMENT, description="The appointment's id.", json_schema_extra=AN_APPOINTMENT
    )
    number: _text(24, 1) | None = Field(
        None,
        validate_default=True,
        title=T_APPOINTMENT,
        description="The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known.",
        json_schema_extra=NUMBER_SAID,
    )

    @field_validator("number")
    @classmethod
    def _number(cls, value, info: ValidationInfo):
        return _named(value, info, "id", SAY_WHICH_APPOINTMENT)


class AppointmentIdIn(In):
    """An appointment by its id alone: the one a deleted appointment keeps (APPOINTMENT-F11), the same in a separate
    copy of the business and in the business."""

    id: UUID = Field(title=T_APPOINTMENT, description="The appointment's id.")


class HistoryIn(AppointmentRefIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"number": "APT-20261019-0004", "limit": 20}]})

    limit: int = Field(
        100, ge=1, le=100, description="How many lines to return (1 to 100)."
    )
    offset: int = Field(0, ge=0, description="How many lines to skip.")


class ForCustomerIn(CustomerOf):
    model_config = ConfigDict(json_schema_extra={"examples": [{"customer": "Lucía Martín", "upcoming": True}]})

    upcoming: bool = Field(
        False,
        description="True: only the ones still to come that can be moved or cancelled (pending or confirmed, not over "
        "yet), the next one first.",
    )
    limit: int = Field(
        10,
        ge=1,
        le=100,
        description="How many appointments (1 to 100).",
    )
    offset: int = Field(0, ge=0, description="How many to skip.")


class CountForServiceIn(ServiceRefIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"service": "Haircut"}]})


class LineOut(Schema):
    service_id: UUID = Field(description="The service's id.")
    name: str = Field(description="The service's name when it was booked.")
    price: int = Field(description="Its price when it was booked, in cents.", json_schema_extra={"money": True})
    duration_minutes: int = Field(description="How many minutes it lasts.")


class AppointmentRow(Schema):
    """An appointment as the agenda lists it: no contact and no notes."""

    id: UUID = Field(description="The appointment's id.")
    number: str = Field(description="Its number (APT-20261019-0004).")
    customer_id: UUID = Field(description="The customer's card id (Customers).")
    customer_name: str = Field(description="Empty when the customer's data was erased.")
    staff_id: UUID | None = Field(
        description="Empty = unassigned (its professional left)."
    )
    staff_name: str = Field(description="Empty while unassigned.")
    start: dt.datetime = Field(description="On the business's clock.")
    end: dt.datetime = Field(description="When it ends, at the business's time.")
    duration_minutes: int = Field(description="How many minutes it lasts.")
    status: Status = Field(description="pending (to confirm), confirmed, in_progress, completed, cancelled or no_show.")
    status_label: str = Field(description="Its status as the screens name it, in the language of the request.")
    source: Source = Field(
        description="How it was booked: counter or phone (the team), online or whatsapp (the customer)."
    )
    services: list[LineOut] = Field(description="Its services, in order.")
    service_names: str = Field(description="The services' names, joined.")
    total: int = Field(description="The sum of its services' prices, in cents.", json_schema_extra={"money": True})
    booked_by_customer: bool = Field(description="Whether the customer booked it herself.")
    sale_id: UUID | None = Field(
        description="The sale that charged it; empty = not charged."
    )
    order_id: UUID | None = Field(
        description="The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it."
    )
    recurring_id: UUID | None = Field(description="The repeating appointment it belongs to; empty = none.")
    recurring_state: SeriesState | None = Field(
        description="How the repeating appointment it comes from stands: active, paused, finished (no dates left) or "
        "deleted (it no longer exists: only its appointments are kept); empty = it comes from none."
    )
    occurrence_date: dt.date | None = Field(
        description="The date of the repeating appointment it was booked for; empty = it does not repeat."
    )


class AppointmentOut(AppointmentRow):
    customer_phone: str | None = PHONE
    customer_email: str | None = EMAIL
    notes: str = Field(description="Notes the customer may see.")
    internal_notes: str = Field(description="Notes for the team only.")
    cancelled_at: dt.datetime | None = Field(description="When it was cancelled; empty = it was not.")
    cancellation_reason: str = Field(description="Why it was cancelled, if said.")
    cancelled_by_customer: bool = Field(description="Whether the customer cancelled it herself.")
    charged_at: dt.datetime | None = Field(description="When it was charged at the till; empty = not charged.")
    created_at: dt.datetime = Field(description="When it was booked.")
    updated_at: dt.datetime = Field(description="When it last changed.")
    start_date_label: str = Field(
        description="Its day ready to say, in the caller's language on the business's clock (e.g. martes, 5 de "
        "marzo de 2030)."
    )
    start_time_label: str = Field(
        description="Its hour ready to say, in the caller's language on the business's clock (e.g. 10:30 AM, 10:30)."
    )
    label: str = Field(
        description="The words a card names it by, in the caller's language: its customer, day, hour and professional."
    )


class AppointmentsOut(Schema):
    rows: list[AppointmentOut] = Field(description="The appointments booked, by their start.")


class HistoryOut(Schema):
    id: UUID = Field(description="The entry's id.")
    action: HistoryAction = Field(description="What happened to the appointment.")
    at: dt.datetime = Field(description="When it happened.")
    actor: str = Field(description="Who did it: a person's name, an API key's or the platform's own mark.")
    by_customer: bool = Field(description="Whether the customer did it herself.")
    by_platform: bool = says_platform("actor")
    reason: str = Field(description="Why, if said.")
    old_value: dict = Field(description="What it had before, only what changed.")
    new_value: dict = Field(description="What it has since, only what changed.")


class HistoryPage(Page[HistoryOut]):
    pass


class VisitOut(AppointmentRow):
    notes: str = Field(description="Notes the customer may see.")
    internal_notes: str = Field(description="Notes for the team only.")


class VisitPage(Page[VisitOut]):
    pass


class CountOut(Schema):
    count: int = Field(description="How many appointments.")
    earliest: dt.datetime | None = Field(
        description="The first one's start; empty when there is none."
    )


class NoticesIn(In):
    model_config = ConfigDict(json_schema_extra={"examples": [{"since": "2026-10-19T09:00:00+02:00", "limit": 10}]})

    since: dt.datetime | None = Field(
        None, description="Only what happened from this instant on; empty = the last 24 hours."
    )
    limit: int = Field(20, ge=1, le=50, description="How many notices, the newest first (1 to 50).")


class NoticeOut(Schema):
    kind: Literal["booked", "cancelled"] = Field(
        description="booked: the customer booked it herself; cancelled: she cancelled it herself."
    )
    at: dt.datetime = Field(description="When she did it.")
    id: UUID = Field(description="The appointment's id.")
    number: str = Field(description="Its number (APT-20261019-0004).")
    customer_name: str = Field(description="Empty once the customer's data was erased.")
    service_names: str = Field(description="Its services, by name.")
    staff_name: str = Field(description="The professional's name; empty = nobody yet.")
    start: dt.datetime = Field(description="When it starts, at the business's time.")
    start_date_label: str = Field(description="Its day ready to say, in the caller's language.")
    start_time_label: str = Field(description="Its hour ready to say, in the caller's language on the business's clock.")


class NoticesOut(Schema):
    rows: list[NoticeOut] = Field(description="The notices, the newest first.")
