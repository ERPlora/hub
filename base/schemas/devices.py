"""Schemas of the business's devices (``base.device.*``) and the PIN (``base.pin.set``)."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field

from base.schemas.assistant import names
from base.who_acted import PersonName


#: A device as Settings › Devices tells it from another (``DeviceOut.label``).
DEVICE_NAMES = ("label",)

MODE = (
    "shared: a till many use, with the PIN pad when the business asks for it; personal: one person's, without the "
    "PIN pad and with longer sessions."
)


class PinSetIn(Schema):
    pin: str = Field(
        title=gettext_noop("New PIN"),
        max_length=16,
        description="The new PIN: digits only, as many as the business asks for.",
        examples=["4821"],
    )
    current: str = Field(
        title=gettext_noop("Current PIN"),
        default="",
        max_length=16,
        description="The PIN it replaces, when the person has one.",
        examples=["1357"],
    )


class PinSetOut(Schema):
    set: bool = Field(description="The PIN was saved.", examples=[True])


class DeviceCurrentIn(Schema):
    """No input: the device of the browser that asks (its cookie)."""


class DeviceCurrentOut(Schema):
    known: bool = Field(description="Whether someone entered this hub with an account from this browser.")
    mode: Literal["shared", "personal"] = Field(
        description=MODE, examples=["shared"]
    )
    mode_set_by: PersonName = Field(
        description="Who chose the mode; empty while it is the factory one.", examples=["Manolo García"]
    )
    mode_set_at: dt.datetime | None = Field(
        description="When the mode was chosen, ISO 8601; null while it is the factory one."
    )


class DeviceModeIn(Schema):
    mode: Literal["shared", "personal"] = Field(description=MODE, examples=["personal"])


class DeviceListIn(Schema):
    """No input: every device of the hub."""


class DeviceOut(Schema):
    id: UUID = Field(description="The device's id.", examples=["0190f7a1-5c6d-7e8f-9a01-b2c3d4e5f607"])
    name: str = Field(description="The one the business gave it; empty when it has none.", examples=["Barra"])
    agent: str = Field(
        description="«Chrome · Android»: how it is recognised before it has a name.", examples=["Chrome · Android"]
    )
    label: str = Field(
        description="How Devices tells it apart: its name or, with none, what it is, and «The one you are using» when "
        "it is the one in hand; empty when it has neither a name nor a browser it knows."
    )
    mode: Literal["shared", "personal"] = Field(description=MODE, examples=["shared"])
    current: bool = Field(description="The one the person who asks is using.")
    in_use: bool = Field(
        description="Someone used it in the last 5 minutes, or it has the hub open and connected (a screen that only "
        "looks, like Kitchen's), on a session still open."
    )
    session_until: dt.datetime | None = Field(description="When its open session ends, if it has one.")
    last_used_at: dt.datetime = Field(
        title=gettext_noop("Last used"),
        description="Its last activity or its last entry, whichever came later; also while its session is still open.",
    )
    last_entry_at: dt.datetime = Field(
        title=gettext_noop("Last entry"), description="When someone last entered on it: with their account, a PIN or a badge."
    )
    last_user: str = Field(description="The name of whoever entered on it last.", examples=["Lucía Fernández"])
    created_at: dt.datetime = Field(description="When the hub first knew it.")
    unused: bool = Field(description="Nobody entered on it in 30 days and it is not the one in hand.")


class DeviceListOut(Schema):
    devices: list[DeviceOut] = Field(description="The last used first.")
    unused: int = Field(description="How many of them «Remove the unused» would remove.", examples=[2])


class DeviceRenameIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Device"),
        description="The device's id, as the list of devices gives it.",
        examples=["0190f7a1-5c6d-7e8f-9a01-b2c3d4e5f607"],
        json_schema_extra=names("base.device.detail", name=DEVICE_NAMES),
    )
    name: str = Field(
        max_length=80, description="«Bar», «Kitchen»: 60 characters at most once trimmed.", examples=["Barra"]
    )


class DeviceByIdIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Device"),
        description="The device's id, as the list of devices gives it.",
        examples=["0190f7a1-5c6d-7e8f-9a01-b2c3d4e5f607"],
        json_schema_extra=names("base.device.detail", name=DEVICE_NAMES),
    )


class DeviceRemovalOut(Schema):
    last_used_at: dt.datetime = Field(title=gettext_noop("Last used"))
    yours: str = Field(
        title=gettext_noop("It is the device you are using"),
        description="What removing it does to the person's session; empty when it is another device.",
    )


class DeviceRemoveOut(Schema):
    removed: int = Field(description="Devices removed: always 1; one no longer registered is not found.", examples=[1])
    yours: bool = Field(description="It was the device of the person who removed it: their session ended too.")


class DevicePruneIn(Schema):
    """No input: the devices nobody entered in 30 days, never the one in hand."""


class DevicePruneOut(Schema):
    removed: int = Field(description="Devices removed.", examples=[2])


class DeviceUnusedOut(Schema):
    count: int = Field(title=gettext_noop("Devices to remove"))
    devices: list[Annotated[UUID, Field(json_schema_extra=names("base.device.detail", name=DEVICE_NAMES))]] = Field(
        title=gettext_noop("Which"), description="The last entered first."
    )
