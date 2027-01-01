"""What the schemas of the printing app share: the types and limits of their fields, the titles and record marks
the assistant's card reads, pages and the closed input."""

from typing import Annotated, Any, Generic, Literal, TypeVar, get_args
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import BeforeValidator, ConfigDict, StringConstraints

from base.schemas.assistant import names

T = TypeVar("T")

#: Printers one device asks for at once: more than any business has next to one till.
MAX_CLAIM_PRINTERS = 20

# How the Printing screens name the data the models do not (the assistant's card names each datum by its title).
JOB = gettext_noop("Job")
ATTEMPT = gettext_noop("Attempt")
REFERENCE = gettext_noop("Reference")

# The assistant's card names the record a write acts on by these reads (base/assistant/cards.py ``REFERS``), run as whoever
# asks, never by its id: a printer and a device by their names, as the Printers and Devices screens; a job as the queue
# titles it («Receipt T-000123»). Whoever prints or sets up the printers reads them all.
A_PRINTER = names("printing.printer.get", by="printer_id")
A_DEVICE = names("printing.device.detail", by="device_id")
A_JOB = names("printing.job.get", by="job_id", name=("label",))
# A printer or a job said by words is read as the write will find it, so the card names the one found («ZZA-Cocina» for
# «zza-cocina», a job as the queue titles it), never only the words; beside its id, the write takes it by the id.
A_PRINTER_SAID = names("printing.printer.find", by="printer", as_said=True, unless=("printer_id",))
A_JOB_PRINTER_SAID = names("printing.printer.check", by="printer", as_said=True)
A_JOB_SAID = names("printing.job.check", by="reference", name=("label",), as_said=True, unless=("job_id",))
#: A printer of a list of them, by its id (a device's printers).
PrinterId = Annotated[UUID, Field(json_schema_extra=A_PRINTER)]

# The ids the examples of the schemas show: a printer, a job and a device's registration (UUIDv7, as every key), and a
# device's own id (the one its browser profile keeps).
PRINTER_ID_EXAMPLE = "0193a5e2-7c4b-7d21-9f3a-5b8c2e1d4a60"
JOB_ID_EXAMPLE = "0193a5f0-1e2d-7a45-8b6c-3d9e0f1a2b3c"
DEVICE_ID_EXAMPLE = "0193a4c8-5d6e-7f80-a1b2-c3d4e5f6a7b8"
OWN_DEVICE_ID_EXAMPLE = "3f1c9a52-6b0e-4c1d-9a77-0d2b5f8e4c11"


def _text(max_length: int, min_length: int = 0) -> type[str]:
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


def _cut(max_length: int):
    """Trim and cut a text that comes from a device (an error), instead of refusing it for its length."""

    def cut(value: Any) -> Any:
        return value.strip()[:max_length] if isinstance(value, str) else value

    return BeforeValidator(cut)


Name = _text(100, 1)
Reason = _text(500)
JobKey = _text(128, 1)
DeviceName = _text(128, 1)
DeviceError = Annotated[str, _cut(500), StringConstraints(min_length=1, max_length=500)]
Usage = Literal["receipt", "kitchen", "bar", "label"]
PrinterKind = Literal["network", "usb", "bluetooth", "system"]
PaperWidth = Literal[80, 58]
PrintMode = Literal["graphic", "text"]
GraphicCommand = Literal["raster", "graphics", "column"]
Encoding = Literal["cp437", "cp850", "cp852", "cp858", "cp1252", "utf8"]
JobKind = Literal["document", "test_page", "drawer"]
JobFormat = Literal["receipt", "a4"]
JobStatus = Literal["pending", "sent", "done", "failed", "unknown", "cancelled"]
#: What the device says reached the printer of a job that did not print: nothing, or part of it.
Delivery = Literal["not_sent", "unknown"]
PrinterState = Literal["ready", "waiting", "failing", "inactive"]
DocumentType = Literal[
    "receipt",
    "kitchen_order",
    "invoice",
    "delivery_note",
    "barcode_label",
    "cash_session_report",
    "prebill",
    "qr_card",
    "generic",
]
#: A job's document as the queue answers it: one of those, or empty for a test page or the drawer.
DOCUMENT_TYPE_OR_NONE = {"enum": ["", *get_args(DocumentType)]}
SortDir = Literal["asc", "desc"]


class Closed(Schema):
    """An input that refuses fields it does not know (a typo is a 422, never silently ignored)."""

    model_config = ConfigDict(extra="forbid")


class EmptyIn(Closed):
    pass


class PageIn(Closed):
    limit: int = Field(50, ge=1, le=100, description="Rows per page, 1 to 100.", examples=[20])
    offset: int = Field(0, ge=0, description="Rows to skip.", examples=[40])


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="Rows that match, in every page.")
    limit: int = Field(description="Rows per page asked.")
    offset: int = Field(description="Rows skipped.")
