"""What ``printing.device.health`` answers: whether the station of a function answers now."""

from typing import Literal

from ninja import Field, Schema

from apps.printing.schemas.fields import Usage

StationState = Literal["ok", "no_signal", "not_configured"]


class DeviceHealthOut(Schema):
    usage: Usage = Field(description="The function asked about.")
    state: StationState = Field(
        description="ok: a device set up here that reaches an active printer of this function on receipt paper gave "
        "news in the last 90 s, and that printer answers; no_signal: there is such a device, but none gave news in the "
        "last 90 s, or the printers it reaches do not answer; not_configured: there is none."
    )
    printer_error: str | None = Field(
        description="With no_signal while such a device is on: why its printer does not answer, in the reader's "
        "language (the last error the device said). Null otherwise."
    )
