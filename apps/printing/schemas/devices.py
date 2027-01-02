"""Schemas of the devices that print (PRINTING-F18): setting one up, the list, one of them and who covers a
function."""

from datetime import datetime
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from apps.printing.schemas.fields import (
    A_DEVICE,
    DEVICE_ID_EXAMPLE,
    MAX_CLAIM_PRINTERS,
    PRINTER_ID_EXAMPLE,
    Closed,
    DeviceName,
    Name,
    PageIn,
    PrinterId,
    Usage,
)
from base.who_acted import PersonName

NOTHING_TO_CHANGE_DEVICE = _("Say what changes in the device: its name or its printers.")


class DevicePrinterOut(Schema):
    id: UUID = Field(description="The printer's id.")
    name: str = Field(description="Its name.")
    usage: Usage = Field(description="What it prints.")
    is_active: bool = Field(description="It takes jobs.")


class DeviceOut(Schema):
    id: UUID = Field(description="The device's registration id. The device's own id is never shown: it proves the device.")
    name: str = Field(description="Its name, as the business calls it (Counter till).")
    printers: list[DevicePrinterOut] = Field(description="The printers it reaches and prints for, by name.")
    registered_at: datetime = Field(description="When it was set up to print.")
    registered_by: PersonName = Field(description="Who set it up.")
    last_seen_at: datetime | None = Field(
        description="When it last gave news: set up from it, connected to print (each beat) or asked for a job; none = "
        "never yet. Without news for 90 s it counts as off."
    )
    this_device: bool = Field(description="It is the device asking.")
    signed_out: bool = Field(
        description="Its session was closed because someone entered on another device and the plan covers no more "
        "devices at a time: it prints nothing until someone enters on it again."
    )


class DeviceRegisterIn(Closed):
    name: Name = Field(
        description="The device's name, as the business calls it: Counter till, Kitchen tablet.",
        examples=["Counter till"],
    )
    printers: list[PrinterId] = Field(
        max_length=MAX_CLAIM_PRINTERS,
        description="The active printers this device reaches and prints for (their ids).",
        examples=[[PRINTER_ID_EXAMPLE]],
    )


class DeviceRefIn(Closed):
    device_id: UUID = Field(
        title=gettext_noop("Device"),
        description="The device's registration id (printing.device.list).",
        examples=[DEVICE_ID_EXAMPLE],
        json_schema_extra=A_DEVICE,
    )


class DeviceUpdateIn(DeviceRefIn):
    name: Name | None = Field(None, description="Its new name.", examples=["Kitchen tablet"])
    printers: list[PrinterId] | None = Field(
        None,
        max_length=MAX_CLAIM_PRINTERS,
        description="The active printers it reaches from now on (their ids).",
        examples=[[PRINTER_ID_EXAMPLE]],
    )

    @model_validator(mode="after")
    def _changes(self):
        if self.name is None and self.printers is None:
            raise ValueError(str(NOTHING_TO_CHANGE_DEVICE))
        return self


class DeviceListIn(PageIn):
    pass


class CoverageIn(Closed):
    usage: Usage = Field(description="The function: receipt, kitchen, bar or label.", examples=["kitchen"])


class CoverageOut(Schema):
    usage: Usage = Field(description="The function asked about.")
    configured: bool = Field(
        description="A device set up here (not retired) reaches an active printer of this function on receipt paper: "
        "its papers come out, whether that device is on right now or not."
    )
    count: int = Field(
        description="Its jobs that have waited a minute or more that nothing prints: their printer is reached by no "
        "device seen in the last 90 s, they wait for a printer of their function and paper that none reaches, or the "
        "device is on but their printer does not answer (switched off, off the network)."
    )
    body: str | None = Field(
        description="Why they do not come out when the device is on but their printer does not answer: what the device "
        "said, in the reader's language (the bell says it instead of asking to open the ERPlora app). Null otherwise."
    )


class DeviceGetIn(Closed):
    device: DeviceName = Field(description="The device's own id, as its hello says it (base's /ws/print).")


class DeviceSeenIn(Closed):
    device: DeviceName = Field(description="The device's own id, as its hello says it (base's /ws/print).")


class DeviceSeenOut(Schema):
    seen: bool = Field(description="A device set up here (not retired) has that id: it is there now.")


class DeviceGetOut(Schema):
    device: DeviceOut | None = Field(description="The device set up with that id; none = not set up here, or retired.")
    retired: bool = Field(
        description="It was set up here and retired: it prints nothing, and printing from it does not set it up "
        "again; only setting it up again from the device brings it back."
    )


class DeviceDutiesIn(Schema):
    devices: list[UUID] = Field(max_length=100, description="Ids of the hub's devices (base's) to say what they print.")


class DeviceDutyOut(Schema):
    device: UUID = Field(description="The hub's device.")
    text: str = Field(description="What it prints, in a line: the printers it prints on.")


class DeviceDutiesOut(Schema):
    duties: list[DeviceDutyOut] = Field(description="A line per device that prints.")


class ReceiptsHereOut(Schema):
    allowed: bool = Field(
        description="The device asking may print the bill and the receipt: always while the settings let any device, "
        "else only one set up with an active receipt printer of its own."
    )
