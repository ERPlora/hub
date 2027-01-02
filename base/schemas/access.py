"""Schemas of the way in by PIN and the business's access settings (``base.access.*``)."""

from typing import Literal

from django.utils.translation import gettext_lazy as _
from ninja import Schema
from pydantic import Field, ValidationInfo, field_validator

#: Settings offers asking again after inactivity only with its minutes: none are made up nor the stored ones applied.
SAY_THE_MINUTES = _("Say after how many minutes without use it asks again: 1, 5, 10, 15 or 30.")


# ── The way in: devices, PIN, badge, the business's dial and the person's profile ────────────────────────────────


class AccessDoorIn(Schema):
    """No input: the door of the browser that asks (its device cookie), with a session or without."""


class PinPersonOut(Schema):
    id: str = Field(
        description="The person's way in on this hub (what a PIN entry names), never their account.",
        examples=["0190f3a2-7c1e-7b4d-9a52-3e8f1c6d2b10"],
    )
    name: str = Field(description="The person's name as the grid shows it.", examples=["Lucía Fernández"])
    initials: str = Field(description="The initials on the person's tile.", examples=["LF"])
    pin_length: int = Field(
        description="How many digits this person's PIN has: their pad enters at the last one.", examples=[4]
    )


class AccessDoorOut(Schema):
    pin: bool = Field(description="Whether this browser offers the PIN pad: a shared device of the hub that asks.")
    people: list[PinPersonOut] = Field(description="The faces of the grid; none where the PIN is not offered.")
    wait: int = Field(
        description="Seconds this address still waits after too many wrong PINs; 0 when it may try.", examples=[0]
    )
    plan_url: str = Field(
        description="erplora.com's plans, for «Upgrade plan» when another device's entry ended this one; empty in "
        "ERPlora's own business, which has no plan."
    )



class AccessSettingsIn(Schema):
    """No input."""


PIN_MINUTES = {"choices_of": "pin_minutes"}
PIN_DIGITS = {"choices_of": "pin_digits"}


POLICY = (
    "When the PIN pad asks who is at the till: always (again after the minutes without use), per_shift (once, until "
    "signing out) or never (no PIN pad)."
)


class AccessSettingsOut(Schema):
    pin_policy: Literal["always", "per_shift", "never"] = Field(description=POLICY, examples=["per_shift"])
    pin_inactivity_minutes: Literal[1, 5, 10, 15, 30] = Field(
        description="Minutes without use before the PIN pad asks again; only used with pin_policy always.",
        examples=[5],
        json_schema_extra=PIN_MINUTES,
    )
    pin_length: Literal[4, 6] = Field(
        description="How many digits a new PIN has; PINs of the other length keep working.",
        examples=[4],
        json_schema_extra=PIN_DIGITS,
    )
    can_change: bool = Field(description="Whether the person who asks may change them (who runs the hub).")


class AccessSettingsUpdateIn(Schema):
    """Only the fields sent change (each control saves on its own); at least one."""

    pin_policy: Literal["always", "per_shift", "never"] | None = Field(
        None, description=POLICY + " Not sent: unchanged.", examples=["always"]
    )
    pin_inactivity_minutes: Literal[1, 5, 10, 15, 30] | None = Field(
        None,
        validate_default=True,
        description="Minutes without use before it asks again; needed with pin_policy always, and only used with it.",
        examples=[5],
        json_schema_extra=PIN_MINUTES,
    )
    pin_length: Literal[4, 6] | None = Field(
        None, description="Digits of a new PIN, 4 or 6. Not sent: unchanged.", examples=[6], json_schema_extra=PIN_DIGITS
    )

    @field_validator("pin_inactivity_minutes")
    @classmethod
    def _minutes_with_always(cls, minutes: int | None, info: ValidationInfo) -> int | None:
        if minutes is None and info.data.get("pin_policy") == "always":
            raise ValueError(str(SAY_THE_MINUTES))
        return minutes


class SessionIdleIn(Schema):
    """No input: the device of the browser that asks (its device cookie)."""


class SessionIdleOut(Schema):
    switch_user: bool = Field(
        description="Whether this device offers «Switch user»: a shared device of a business that asks for the PIN, "
        "with somebody of it who has one."
    )
    idle_minutes: int | None = Field(
        description="After how many minutes without use this device's session closes; null: it does not (a personal "
        "device, or a business that does not always ask)."
    )
