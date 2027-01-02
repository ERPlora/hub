"""The settings of the public page and the diary's rules it applies: what the owner changes and what she reads."""

from typing import Annotated

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from apps.appointment.schemas.settings import AdvanceDays
from apps.online_booking.schemas.fields import In, _text
from base.schemas.assistant import colour
from base.schemas.shapes import NOT_A_COLOUR, says_shape

#: The page's own texts.
MAX_TEXT = 2000

# The assistant's card paints its swatch beside it.
Colour = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=7, pattern=r"^#[0-9A-Fa-f]{6}$"),
    says_shape(NOT_A_COLOUR),
    Field(json_schema_extra=colour()),
]
Text = _text(MAX_TEXT)


class SettingsIn(In):
    """Only what is sent changes, all of it or nothing; the rules are the diary's (Citas)."""

    model_config = ConfigDict(
        json_schema_extra={"examples": [{"is_enabled": True, "require_email": True, "min_booking_notice": 120}]}
    )

    is_enabled: bool | None = Field(None, description="The public page takes bookings.", examples=[True])
    page_title: _text(120) | None = Field(
        None,
        description="The page's title; empty: its usual title, in the visitor's language.",
        examples=["Book at Lola's"],
    )
    welcome_message: Text | None = Field(
        None, description="The text at the top of the page.", examples=["Book your cut or colour in a minute."]
    )
    primary_color: Colour | None = Field(
        None, description="The page's colour, as #RRGGBB.", examples=["#B5651D"]
    )
    require_email: bool | None = Field(
        None, description="The customer must leave her email.", examples=[True]
    )
    max_upcoming_per_customer: int | None = Field(
        None,
        ge=1,
        le=50,
        description="How many upcoming online bookings one mobile may hold at once (1 to 50).",
        examples=[3],
    )
    allow_staff_selection: bool | None = Field(
        None, description="The customer may choose the professional.", examples=[True]
    )
    allow_notes: bool | None = Field(None, description="The customer may leave a note.", examples=[False])
    confirmation_message: Text | None = Field(
        None,
        description="What the customer reads once she has booked; empty = the page's own.",
        examples=["Thank you! See you soon at Lola's."],
    )
    cancellation_policy: Text | None = Field(
        None,
        description="The cancellation policy the customer reads.",
        examples=["Cancel at least 24 hours ahead, please."],
    )
    min_booking_notice: int | None = Field(
        None,
        ge=0,
        le=10080,
        title=gettext_noop("Minimum booking notice (minutes)"),
        description="Diary rule: minutes ahead the customer must book (0 to 10080).",
        examples=[120],
    )
    max_advance_booking: AdvanceDays | None = Field(
        None,
        title=gettext_noop("Book at most this far ahead (days)"),
        description="Diary rule: days ahead one may book; 0 = no limit.",
        examples=[60],
    )
    slot_interval: int | None = Field(
        None,
        ge=5,
        le=240,
        title=gettext_noop("Slot interval (minutes)"),
        description="Diary rule: minutes between free times (5 to 240).",
        examples=[15],
    )
    auto_confirm_online: bool | None = Field(
        None,
        title=gettext_noop("Confirm the customer's bookings automatically"),
        description="Diary rule: the customer's bookings are born confirmed (false: pending, to review).",
        examples=[False],
    )
    allow_customer_cancellation: bool | None = Field(
        None,
        title=gettext_noop("Let the customer cancel her booking"),
        description="Diary rule: the customer may cancel her booking.",
        examples=[True],
    )
    cancellation_notice_hours: int | None = Field(
        None,
        ge=0,
        le=720,
        title=gettext_noop("Minimum notice to cancel (hours)"),
        description="Diary rule: hours before the start she may still cancel (0 to 720).",
        examples=[24],
    )


class SettingsOut(Schema):
    """The page's own settings and the diary's booking rules it applies, as saved."""

    is_enabled: bool = Field(description="True: the public page takes bookings.")
    page_title: str = Field(description="The page's title; empty = its usual one.", examples=["Book at Lola's"])
    welcome_message: str = Field(
        description="The text at the top of the page.", examples=["Book your cut or colour in a minute."]
    )
    primary_color: str = Field(description="The page's colour, as #RRGGBB.", examples=["#B5651D"])
    require_email: bool = Field(description="True: the customer must leave her email.")
    max_upcoming_per_customer: int = Field(
        description="Upcoming online bookings one mobile may hold at once.", examples=[3]
    )
    allow_staff_selection: bool = Field(description="True: the customer may choose the professional.")
    allow_notes: bool = Field(description="True: the customer may leave a note.")
    confirmation_message: str = Field(description="What the customer reads once booked; empty = the page's own.")
    cancellation_policy: str = Field(
        description="The cancellation policy the customer reads.", examples=["Cancel at least 24 hours ahead, please."]
    )
    min_booking_notice: int = Field(description="Diary rule: minutes ahead the customer must book.", examples=[120])
    max_advance_booking: int = Field(description="Diary rule: days ahead one may book; 0 = no limit.", examples=[60])
    slot_interval: int = Field(description="Diary rule: minutes between free times.", examples=[15])
    auto_confirm_online: bool = Field(
        description="Diary rule: true = online bookings are born confirmed, else pending."
    )
    allow_customer_cancellation: bool = Field(description="Diary rule: true = the customer may cancel with her link.")
    cancellation_notice_hours: int = Field(
        description="Diary rule: hours before the start she may still cancel.", examples=[24]
    )
    timezone: str = Field(description="The business's time zone (IANA).", examples=["Europe/Madrid"])
