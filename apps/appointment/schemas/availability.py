"""Free times, and whether one time is free."""

import datetime as dt
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import ConfigDict, model_validator

from apps.appointment.schemas.fields import D_START, MAX_SERVICES, In, Minutes, Said
from apps.appointment.schemas.references import ServiceRefIn

SAY_THE_LENGTH = _("Say the services or how many minutes it lasts.")


class ServicesByScalar(In):
    """The services as query-string scalars (a GET): ids, or names as a person says them."""

    service_ids: list[UUID] | None = Field(
        None, max_length=MAX_SERVICES, description="The services' ids, in order."
    )
    services: list[Said] | None = Field(
        None, max_length=MAX_SERVICES, description="The services' names, in order (e.g. Haircut)."
    )
    duration_minutes: Minutes | None = Field(
        None, description="The length when no services are said."
    )

    @model_validator(mode="after")
    def _length(self):
        if not self.service_ids and not self.services and self.duration_minutes is None:
            raise ValueError(str(SAY_THE_LENGTH))
        return self

    def service_refs(self) -> list[ServiceRefIn]:
        return [ServiceRefIn(service_id=service_id) for service_id in self.service_ids or []] + [
            ServiceRefIn(service=name) for name in self.services or []
        ]


class SlotsIn(ServicesByScalar):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"services": ["Haircut"], "date": "2026-10-19", "staff": "Inés"}]}
    )

    date: dt.date = Field(description="The business day (YYYY-MM-DD).")
    staff_id: UUID | None = Field(
        None, description="Only this professional; empty = every one who can do it."
    )
    staff: Said | None = Field(None, description="Only this professional, by name.")
    exclude_id: UUID | None = Field(
        None,
        description="An appointment being moved: its own time does not count, and its services count even if archived.",
    )
    for_customer: bool = Field(
        False,
        description="True when the customer books: the minimum notice applies and nothing overlaps.",
    )


class CheckIn(ServicesByScalar):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"services": ["Haircut"], "start": "2026-10-19T17:00", "staff": "Inés"}]}
    )

    start: dt.datetime = Field(description=D_START)
    staff_id: UUID | None = Field(
        None, description="The professional's id; empty = the business alone."
    )
    staff: Said | None = Field(None, description="The professional's name.")
    exclude_id: UUID | None = Field(
        None,
        description="An appointment being moved: its own time does not count, and its services count even if archived.",
    )
    for_customer: bool = Field(False, description="True when the customer books.")


class SlotOut(Schema):
    start: dt.datetime = Field(description="When the appointment would start, at the business's time.")
    end: dt.datetime = Field(description="When it would end.")
    within_notice: bool = Field(
        description="Inside the minimum notice: only the front desk is offered it."
    )
    staff_ids: list[UUID] = Field(description="The professionals free at that time.")


class WindowOut(Schema):
    start: dt.datetime = Field(description="From.")
    end: dt.datetime = Field(description="To.")


class SlotsOut(Schema):
    date: dt.date = Field(description="The business day.")
    timezone: str = Field(description="The business's time zone (IANA).")
    duration_minutes: int = Field(description="How many minutes the appointment would last.")
    windows: list[WindowOut] = Field(
        description="The spans of the day the professional works, inside the calendar's hours: the opening hours, "
        "their shift and their time off; blocked time and appointments do not cut them. Empty: they do not work that "
        "day. Without a professional chosen, the business's opening hours."
    )
    slots: list[SlotOut] = Field(description="The free times, in order; none = the day has no room.")


class ConflictOut(Schema):
    id: UUID = Field(description="The appointment's id.")
    number: str = Field(description="Its number (APT-20261019-0004).")
    customer_name: str = Field(description="The customer's name.")
    start: dt.datetime = Field(description="When it starts, at the business's time.")
    end: dt.datetime = Field(description="When it ends.")


class CheckOut(Schema):
    available: bool = Field(description="Whether the time can be booked.")
    code: str | None = Field(
        description="Why not: invalid_start, in_past, too_soon, too_far, outside_schedule, outside_staff_hours, "
        "blocked or overlap."
    )
    message: str = Field(description="Why not, in the person's language; empty when it can.")
    conflicts: list[ConflictOut] = Field(
        description="The professional's appointments it overlaps."
    )
