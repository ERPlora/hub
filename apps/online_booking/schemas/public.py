"""The public page: what it shows, the services and free times it offers, the booking a customer makes there and her
personal link."""

import datetime as dt
from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import field_validator
from pydantic.json_schema import SkipJsonSchema

from apps.appointment.schemas.fields import A_MEMBER, A_SERVICE, OF_STATUS
from apps.customer.schemas.fields import Email
from apps.online_booking.public_page import LinkOwnerOut, PageOwnerOut, TrapIn
from apps.online_booking.schemas.fields import In, Page, Status, _text
from apps.online_booking.service_price import BookedServiceOut, ProfessionalTermsOut, ServiceTermsOut
from apps.service.schemas.catalog import PricingType
from base.attempt_key import AttemptIn
from base.public_recaptcha import RecaptchaIn

#: Services in one booking made on the page.
MAX_SERVICES = 5

SAME_SERVICE_TWICE = _("Each service only once.")

D_ZONE = "The business's time zone (IANA), the clock of every time here."
D_START = "When it starts, on the business's clock (ISO 8601 with its UTC offset)."
D_END = "When it ends, on the business's clock (ISO 8601 with its UTC offset)."
D_SERVICE_IDS = "The services to book (1 to 5), in order, by their ids as online_booking.public.services lists them."
D_BOOKED_STATUS = (
    "pending (the business will confirm it), confirmed, in_progress, completed, cancelled or no_show (she did not "
    "turn up)."
)
SERVICE_ID = "0193f4d0-8e12-7b34-a5c6-7d8e9f0a1b24"
STAFF_ID = "0193f4c8-5d21-7a6e-b3f0-1c2d3e4f5a63"


class PageOut(PageOwnerOut):
    title: str = Field(description="The page's own title, or «Book an appointment» in the visitor's language.")
    welcome_message: str = Field(
        description="The text at the top of the page; empty = none.", examples=["Book your cut or colour in a minute."]
    )
    primary_color: str = Field(description="The page's colour, as #RRGGBB.", examples=["#B5651D"])
    require_email: bool = Field(description="True: the customer must leave her email to book.")
    allow_staff_selection: bool = Field(description="True: the customer may choose the professional.")
    allow_notes: bool = Field(description="True: the customer may leave a note with her booking.")
    cancellation_policy: str = Field(
        description="The cancellation policy the customer reads; empty = none.",
        examples=["Cancel at least 24 hours ahead, please."],
    )
    min_booking_notice: int = Field(description="Minutes ahead she must book.", examples=[120])
    max_advance_booking: int = Field(
        description="Days ahead she may book; 0 = no limit.", examples=[60]
    )
    allow_customer_cancellation: bool = Field(description="True: the customer may cancel her booking with her link.")
    cancellation_notice_hours: int = Field(
        description="Hours before the start she may still cancel it with her link.", examples=[24]
    )
    timezone: str = Field(description=D_ZONE, examples=["Europe/Madrid"])


class PublicServicesIn(In):
    limit: int = Field(
        50, ge=1, le=100, description="How many services to return (1 to 100).", examples=[20]
    )
    offset: int = Field(0, ge=0, description="How many to skip.", examples=[0])
    search: _text(100) = Field(
        "", description="Part of the service's or its category's name.", examples=["colour"]
    )


class ProfessionalOut(Schema):
    id: UUID = Field(description="The professional's id in Staff.")
    name: str = Field(description="The professional's name.", examples=["Ana López"])


class PublicServiceOut(ServiceTermsOut):
    """With no preference of professional: its price is «from» the lowest when they do not all charge the same."""

    id: UUID = Field(description="The service's id in Services.")
    name: str = Field(description="The service's name.", examples=["Cut and blow-dry"])
    description: str = Field(
        description="Its short description, else its description; empty = none.",
        examples=["Wash, cut and blow-dry, for any length."],
    )
    category: str = Field(description="Its category's name; empty without one.", examples=["Hair"])
    professionals: list[ProfessionalTermsOut] = Field(
        description="Who may do it, with their own price and length; empty when the business does not let the customer choose."
    )


class PublicServicePage(Page[PublicServiceOut]):
    pass


#: Each service by its name on the card.
ServiceIds = Annotated[
    list[Annotated[UUID, Field(json_schema_extra=A_SERVICE)]],
    Field(min_length=1, max_length=MAX_SERVICES),
]


def _different(value: list[UUID]) -> list[UUID]:
    if len(set(value)) != len(value):
        raise ValueError(str(SAME_SERVICE_TWICE))
    return value


class PublicSlotsIn(In):
    service_ids: ServiceIds = Field(
        description=D_SERVICE_IDS, examples=[[SERVICE_ID]]
    )
    date: dt.date = Field(
        description="The business day (YYYY-MM-DD, in the business's time zone).", examples=["2027-01-15"]
    )
    staff_id: UUID | None = Field(
        None, description="The professional chosen, by their id; empty = anybody who does them.", examples=[STAFF_ID]
    )

    _different = field_validator("service_ids")(lambda cls, value: _different(value))


class PublicSlotOut(Schema):
    start: dt.datetime = Field(description=D_START, examples=["2027-01-15T10:30:00+01:00"])
    end: dt.datetime = Field(description=D_END, examples=["2027-01-15T11:15:00+01:00"])
    professionals: list[ProfessionalOut] = Field(
        description="Who is free then; empty when the business does not let the customer choose."
    )


class PublicSlotsOut(Schema):
    date: dt.date = Field(description="The business day asked for (YYYY-MM-DD).", examples=["2027-01-15"])
    timezone: str = Field(description=D_ZONE, examples=["Europe/Madrid"])
    duration_minutes: int = Field(description="How long the services chosen last together, in minutes.", examples=[45])
    slots: list[PublicSlotOut] = Field(description="The free times of that day, earliest first; empty = none.")


class ShownTermsIn(In):
    """A service as the page showed it, with the professional chosen or with no preference: empty what it hides."""

    price: int | None = Field(
        None, ge=0, description="Its price, in cents of the business's currency.", json_schema_extra={"money": True}
    )
    pricing_type: PricingType | None = Field(None, description="How it is priced: fixed, hourly, from, variable or free.")
    duration_minutes: int | None = Field(None, ge=0, description="How long it lasts, in minutes.")


class PublicBookIn(AttemptIn, In, TrapIn, RecaptchaIn):
    service_ids: ServiceIds = Field(
        title=gettext_noop("Services"),
        description=D_SERVICE_IDS,
        examples=[[SERVICE_ID]],
    )
    staff_id: UUID | None = Field(
        None,
        title=gettext_noop("Professional"),
        description="The professional chosen, by their id; empty = anybody free then.",
        json_schema_extra=A_MEMBER,
        examples=[STAFF_ID],
    )
    start: dt.datetime = Field(
        title=gettext_noop("Day and time"),
        description="When it starts: the business's wall-clock date and time (2030-03-05 10:00), one of the free "
        "times of online_booking.public.slots.",
        examples=["2027-01-15T10:30:00"],
    )
    name: _text(200, 1) = Field(description="The customer's full name.", examples=["Lucía Pérez"])
    phone: _text(30, 1) = Field(
        description="Her mobile, as typed; saved in international format.", examples=["612 345 678"]
    )
    email: Email = Field(
        "", description="Her email (required when the business asks for it).", examples=["lucia.perez@example.com"]
    )
    notes: _text(500) = Field(
        "",
        title=gettext_noop("Notes"),
        description="A note for the business (when it allows notes).",
        examples=["First time: my hair is very long."],
    )
    # Out of the OpenAPI and the assistant's tools: only the page sends it; the assistant reads in its answer the price
    # and the length it booked.
    shown_terms: SkipJsonSchema[list[ShownTermsIn] | None] = Field(
        None,
        max_length=MAX_SERVICES,
        description="What the page showed of each service, in order: one that costs or lasts otherwise now books nothing.",
    )

    _different = field_validator("service_ids")(lambda cls, value: _different(value))


class BookedOut(Schema):
    number: str = Field(description="The appointment number the customer quotes.", examples=["APT-20270115-0004"])
    status: Status = Field(description=D_BOOKED_STATUS, json_schema_extra=OF_STATUS, examples=["pending"])
    start: dt.datetime = Field(description=D_START, examples=["2027-01-15T10:30:00+01:00"])
    end: dt.datetime = Field(description=D_END, examples=["2027-01-15T11:15:00+01:00"])
    timezone: str = Field(description=D_ZONE, examples=["Europe/Madrid"])
    services: list[BookedServiceOut] = Field(description="Each service at the price it was booked at.")
    service_names: str = Field(description="The services' names, joined by commas.", examples=["Cut and blow-dry"])
    staff_name: str = Field(description="Who will attend her.", examples=["Ana López"])
    message: str = Field(
        description="What the customer reads now.",
        examples=["We have received your booking. The business will confirm it shortly."],
    )
    token: str = Field(
        description="The customer's personal link token: shown once, never stored in clear."
    )


class TokenIn(In):
    token: _text(100) = Field(
        title=gettext_noop("Personal link"),
        description="The token of the customer's personal link, as online_booking.public.book answered it.",
        examples=["q8Vn2kYw7xLr0TzF4pHc9sJd3mAe6uBg1iKo5NlXyZQ"],
    )


class PublicCancelIn(TokenIn):
    reason: _text(500) = Field(
        "", title=gettext_noop("Reason"), description="Why she cancels (optional).", examples=["I can't make it on Friday."]
    )


class PublicBookingOut(LinkOwnerOut):
    number: str = Field(description="The appointment number the customer quotes.", examples=["APT-20270115-0004"])
    status: Status = Field(description=D_BOOKED_STATUS, json_schema_extra=OF_STATUS, examples=["confirmed"])
    start: dt.datetime = Field(description=D_START, examples=["2027-01-15T10:30:00+01:00"])
    end: dt.datetime = Field(description=D_END, examples=["2027-01-15T11:15:00+01:00"])
    timezone: str = Field(description=D_ZONE, examples=["Europe/Madrid"])
    services: list[BookedServiceOut] = Field(description="Each service at the price it was booked at.")
    service_names: str = Field(description="The services' names, joined by commas.", examples=["Cut and blow-dry"])
    staff_name: str = Field(description="Who will attend her.", examples=["Ana López"])
    can_cancel: bool = Field(description="She may still cancel it from the link.")
    cancel_until: dt.datetime | None = Field(
        description="Until when she may cancel it, on the business's clock; empty = she may not.",
        examples=["2027-01-14T10:30:00+01:00"],
    )
    cancellation_policy: str = Field(
        description="The business's cancellation policy; empty = none.",
        examples=["Cancel at least 24 hours ahead, please."],
    )
