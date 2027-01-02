"""The app's settings: lengths, notice, cancellation and the calendar's hours."""

from typing import Annotated

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.appointment.schemas.fields import In, Minutes
from base.schemas.assistant import no_limit

#: Days ahead one may book, up to a year; 0 is no limit.
AdvanceDays = Annotated[int, Field(ge=0, le=365, json_schema_extra=no_limit())]


class SettingsIn(In):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"min_booking_notice": 120, "auto_confirm_online": True}]}
    )

    default_duration: Minutes | None = Field(
        None, description="Minutes of a booking with no service length."
    )
    min_booking_notice: int | None = Field(
        None,
        ge=0,
        le=10080,
        description="Minutes ahead the customer must book (the front desk books for now).",
    )
    max_advance_booking: AdvanceDays | None = Field(
        None,
        description="Days ahead one may book (up to a year); 0 = no limit (a series then books 90 days).",
    )
    allow_overlapping: bool | None = Field(
        None,
        description="True: the front desk is warned and may book anyway; false: a hard block.",
    )
    allow_customer_cancellation: bool | None = Field(
        None, description="The customer may cancel her appointment."
    )
    cancellation_notice_hours: int | None = Field(
        None, ge=0, le=720, description="Hours before the start she may still cancel."
    )
    calendar_start_hour: int | None = Field(
        None, ge=0, le=23, description="The calendar starts at this hour."
    )
    calendar_end_hour: int | None = Field(
        None, ge=1, le=24, description="The calendar ends at this hour."
    )
    slot_interval: int | None = Field(
        None, ge=5, le=240, description="Minutes between free times."
    )
    auto_confirm_online: bool | None = Field(
        None,
        description="The customer's own bookings are born confirmed (false: pending, to review).",
    )
    offer_rebooking: bool | None = Field(
        None,
        description="Once an appointment is charged at the till, it offers to book the next one with the same "
        "customer, services and professional.",
    )


class SettingsOut(Schema):
    default_duration: int = Field(description="Minutes of a booking whose services have no length.")
    min_booking_notice: int = Field(
        description="Minutes ahead the customer must book; the front desk may book for now."
    )
    max_advance_booking: int = Field(description="Days ahead one may book; 0 = no limit.")
    allow_overlapping: bool = Field(
        description="True: the front desk is warned of an overlap and may book anyway; false: never."
    )
    allow_customer_cancellation: bool = Field(description="Whether the customer may cancel her own appointment.")
    cancellation_notice_hours: int = Field(description="Hours before the start until which the customer may cancel.")
    calendar_start_hour: int = Field(description="The hour the calendar starts at (0 to 23).")
    calendar_end_hour: int = Field(description="The hour the calendar ends at.")
    slot_interval: int = Field(description="Minutes between one free time and the next.")
    auto_confirm_online: bool = Field(
        description="Whether the customer's own bookings are born confirmed; false: pending, to review."
    )
    offer_rebooking: bool = Field(
        description="Whether charging an appointment at the till offers to book the next one."
    )
    timezone: str = Field(description="The business's time zone (IANA).")
