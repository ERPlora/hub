"""The inbox of online bookings: its list, how a booking is named, cancelled and read, and what a delete answers."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ValidationInfo, field_validator, model_validator

from apps.appointment.schemas.fields import AN_APPOINTMENT, OF_STATUS
from apps.customer.schemas.contact import EMAIL, PHONE
from apps.online_booking.schemas.fields import In, Page, Status, _text
from base.schemas.assistant import names

SAY_WHICH_BOOKING = _("Say which booking: its number, or the customer's name, phone or email (and the day).")
END_BEFORE_START = _("The end cannot be before the start.")

# The assistant's card names the record a write acts on as the diary (Citas) names it, read as whoever asks and never
# by its id (base/cards/__init__.py ``REFERS``): a booking is an appointment of it, so it goes by its customer, day, hour and
# professional, as the inbox's «Cancel …'s booking (…)?» dialog says it; a service and a professional, by their names.
#: The word the bookings list calls one («Reserva»).
T_BOOKING = gettext_noop("Booking")
# Said by its number, or by its customer and day, a booking is read as the write will find it (``online_booking.booking.find``,
# which the write checks before its card): the card names the one found, never only the words. Beside its id, or the
# customer beside its number, the write does not use the words, and the card neither reads nor shows them.
FOUND = "online_booking.booking.find"
BY_ITS_NUMBER = {"name_of": "id", **names(FOUND, by="number", name=("label",), unless=("id",))}
BY_ITS_CUSTOMER = {
    "name_of": "id",
    **names(FOUND, by="customer", within=("date",), name=("label",), as_said=True, unless=("id", "number")),
}

BookingSort = Literal[
    "booked_at", "start", "number", "customer_name", "staff_name", "status"
]
Dir = Literal["asc", "desc"]

STATUS_MEANS = (
    "pending (waiting for the business to confirm it), confirmed, in_progress (being attended now), completed, "
    "cancelled or no_show (the customer did not turn up)."
)
D_START = "When it starts, on the business's clock (ISO 8601 with its UTC offset)."
D_PRICE = (
    "Its price when it was booked, in cents of the business's currency, with tax when the business's prices include it."
)
D_TOTAL = "The sum of its services' prices, in cents of the business's currency, with tax when its prices include it."
BOOKING_ID = "01946a2b-7c3d-7e41-9a2b-3c4d5e6f7a81"
STAFF_ID = "0193f4c8-5d21-7a6e-b3f0-1c2d3e4f5a63"


class BookingListIn(In):
    limit: int = Field(
        50, ge=1, le=100, description="How many rows to return (1 to 100).", examples=[20]
    )
    offset: int = Field(
        0, ge=0, description="How many rows to skip, to read the next pages.", examples=[20]
    )
    search: _text(100) = Field(
        "",
        description="Text in the number, the customer's name (and her phone or email, for whoever sees them), a "
        "service or the professional.",
        examples=["Lucía"],
    )
    number: _text(24) | None = Field(
        None, description="Part of the appointment number (APT-…).", examples=["APT-20270115"]
    )
    customer_name: _text(100) | None = Field(
        None, description="Part of the customer's name.", examples=["Pérez"]
    )
    service: _text(100) | None = Field(None, description="Part of a service's name.", examples=["Colour"])
    staff_name: _text(100) | None = Field(
        None, description="Part of the professional's name.", examples=["Ana"]
    )
    status: Status | None = Field(
        None,
        description="Only this status: " + STATUS_MEANS,
        json_schema_extra=OF_STATUS,
        examples=["pending"],
    )
    date_from: dt.date | None = Field(
        None,
        description="Only bookings from this business day on (YYYY-MM-DD, in the business's time zone).",
        examples=["2027-01-15"],
    )
    date_to: dt.date | None = Field(
        None,
        description="Only bookings up to this business day (included; YYYY-MM-DD, in the business's time zone).",
        examples=["2027-01-21"],
    )
    staff_id: UUID | None = Field(
        None, description="Only the bookings of this professional, by their id in Staff.", examples=[STAFF_ID]
    )
    sort: BookingSort = Field(
        "booked_at",
        description="Order by: booked_at (when it was booked, default), start, number, customer_name, staff_name "
        "or status.",
        examples=["start"],
    )
    dir: Dir = Field("desc", description="asc or desc (default: the newest first).", examples=["asc"])

    @field_validator("date_to")
    @classmethod
    def _range(cls, value: dt.date | None, info: ValidationInfo) -> dt.date | None:
        start = info.data.get("date_from")
        if value is not None and start is not None and value < start:
            raise ValueError(str(END_BEFORE_START))
        return value


class BookingRefIn(In):
    id: UUID | None = Field(
        None,
        title=T_BOOKING,
        description="The booking's id (its appointment's id).",
        json_schema_extra=AN_APPOINTMENT,
        examples=[BOOKING_ID],
    )
    number: _text(24, 1) | None = Field(
        None,
        title=T_BOOKING,
        description="The appointment number (APT-YYYYMMDD-NNNN).",
        json_schema_extra=BY_ITS_NUMBER,
        examples=["APT-20270115-0004"],
    )
    customer: _text(200, 1) | None = Field(
        None,
        title=gettext_noop("Customer"),
        description="The customer as a person says it: her name (or part of it) or, for whoever sees them, her phone or her email.",
        json_schema_extra=BY_ITS_CUSTOMER,
        examples=["Lucía Pérez"],
    )
    date: dt.date | None = Field(
        None,
        description="With the customer: the business day of the booking (YYYY-MM-DD, in the business's time zone); "
        "empty = her next one.",
        examples=["2027-01-15"],
    )

    @model_validator(mode="after")
    def _which(self):
        if self.id is None and self.number is None and self.customer is None:
            raise ValueError(str(SAY_WHICH_BOOKING))
        return self


class CancelIn(BookingRefIn):
    reason: _text(500) = Field(
        "",
        title=gettext_noop("Reason"),
        description="Why it is cancelled (optional; kept in its history).",
        examples=["She called: she has the flu and will book again next week."],
    )


class LineOut(Schema):
    service_id: UUID = Field(description="The service's id in Services.")
    name: str = Field(description="The service's name when it was booked.", examples=["Cut and blow-dry"])
    price: int = Field(description=D_PRICE, json_schema_extra={"money": True}, examples=[3500])
    duration_minutes: int = Field(description="How long it was booked for, in minutes.", examples=[45])


class BookingRow(Schema):
    """An online booking as the inbox lists it: the appointment and how to reach the customer."""

    id: UUID = Field(description="The appointment's id.")
    number: str = Field(description="The appointment number (APT-YYYYMMDD-NNNN).", examples=["APT-20270115-0004"])
    customer_id: UUID = Field(description="The customer's card id in Customers.")
    customer_name: str = Field(description="Empty when the customer's data was erased.", examples=["Lucía Pérez"])
    customer_phone: str | None = PHONE
    customer_email: str | None = EMAIL
    staff_id: UUID | None = Field(description="The professional's id in Staff; empty = nobody assigned.")
    staff_name: str = Field(description="The professional's name; empty = nobody assigned.", examples=["Ana López"])
    services: list[LineOut] = Field(description="The services booked, in their order.")
    service_names: str = Field(description="The services' names, joined by commas.", examples=["Cut and blow-dry"])
    start: dt.datetime = Field(description=D_START, examples=["2027-01-15T10:30:00+01:00"])
    date: dt.date = Field(description="Its day apart, on the business's clock.", examples=["2027-01-15"])
    time: dt.time = Field(description="Its time apart, on the business's clock.", examples=["10:30:00"])
    end: dt.datetime = Field(description="When it ends, on the business's clock (ISO 8601 with its UTC offset).")
    duration_minutes: int = Field(description="How long it lasts, in minutes.", examples=[45])
    status: Status = Field(description="Its status: " + STATUS_MEANS, json_schema_extra=OF_STATUS, examples=["pending"])
    total: int = Field(description=D_TOTAL, json_schema_extra={"money": True}, examples=[3500])
    notes: str = Field(description="The customer's note.", examples=["First time: my hair is very long."])
    booked_at: dt.datetime = Field(
        description="When it was booked, on the business's clock (ISO 8601 with its UTC offset)."
    )
    via_page: bool = Field(
        description="Booked on the public page (it has the customer's link)."
    )
    sale_id: UUID | None = Field(description="The sale (ticket) that charged it in the till; empty = not charged.")
    order_id: UUID | None = Field(description="The check opened for it in the till while it is open; empty = none.")


class BookingOut(BookingRow):
    cancelled_at: dt.datetime | None = Field(
        description="When it was cancelled (ISO 8601, UTC); empty = not cancelled."
    )
    cancellation_reason: str = Field(description="Why it was cancelled; empty = no reason given, or not cancelled.")
    cancelled_by_customer: bool = Field(description="True: the customer cancelled it herself, with her link.")


class BookingPage(Page[BookingRow]):
    pass


class BookingFoundOut(Schema):
    id: UUID = Field(description="The booking's id (its appointment's id).")
    label: str = Field(description="How the diary names it, in the reader's language: its customer, day, hour and professional.")


class DeletedOut(Schema):
    id: UUID = Field(description="The deleted booking's id (its appointment's id).")
    deleted: bool = Field(
        description="Always true: the booking left the inbox and the diary (archived, not destroyed)."
    )
