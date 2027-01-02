"""Schemas of the printers (``printing.printer.*``)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from apps.printing.schemas.fields import (
    A_PRINTER,
    A_PRINTER_SAID,
    PRINTER_ID_EXAMPLE,
    Closed,
    Encoding,
    GraphicCommand,
    Name,
    PageIn,
    PaperWidth,
    PrinterKind,
    PrinterState,
    PrintMode,
    SortDir,
    Usage,
    _text,
)
from base.schemas.files import FILE_UPLOAD_BASE64_MAX

SAY_WHICH_PRINTER = _("Say which printer: its id or its name.")
NAMED_PRINTER = (
    "Its name as the business named it, when the id is not known; never its function: a printer said by its function "
    "(«the kitchen one») is the one of that function in printing.printer.list."
)
NOTHING_TO_CHANGE = _("Say what changes in the printer.")

#: What a change may change; ``code_table`` changes to null too (no table selected).
CHANGES = (
    "name",
    "kind",
    "address",
    "port",
    "paper_width",
    "usage",
    "is_active",
    "print_mode",
    "graphic_command",
    "encoding",
    "auto_cut",
)


class PrinterIn(Closed):
    name: Name = Field(description="The printer's name, e.g. Till or Kitchen.", examples=["Kitchen 2"])
    kind: PrinterKind = Field(
        description="How it is connected: network (IP), usb (the computer's print queue), bluetooth (paired) or "
        "system (the computer's own A4 printer).",
        examples=["network"],
    )
    address: _text(255) = Field(
        "",
        description="network: its IP or network name (192.168.1.100); bluetooth: its MAC (AA:BB:CC:DD:EE:FF); usb: "
        "the name of its print queue; system: empty.",
        examples=["192.168.1.50"],
    )
    port: int | None = Field(None, description="network only: its port, 9100 when not given.", examples=[9100])
    paper_width: PaperWidth = Field(
        80,
        description="Its paper: 80 or 58 mm, sent to the ERPlora app with every job (ignored by the system printer).",
        examples=[80],
    )
    usage: Usage = Field(
        description="What it prints: receipt (receipts, invoices, bills, cash reports), kitchen, bar or label.",
        examples=["kitchen"],
    )
    is_active: bool = Field(True, description="It takes jobs.", examples=[True])
    print_mode: PrintMode = Field(
        "graphic",
        description="How the ERPlora app prints on it: graphic (the paper as an image) or text (the text in its "
        "character set).",
        examples=["graphic"],
    )
    graphic_command: GraphicCommand = Field(
        "raster",
        description="The command that draws the image in graphic mode: raster, graphics or column.",
        examples=["raster"],
    )
    encoding: Encoding = Field("cp858", description="The character set of its text.", examples=["cp858"])
    code_table: int | None = Field(
        None,
        description="The code table the app selects before the text (ESC t n, 0 to 255); null selects "
        "none. Left out: the generic table of its character set.",
        examples=[19],
    )
    auto_cut: bool = Field(True, description="It cuts the paper at the end.", examples=[True])


class PrinterRefIn(Closed):
    printer_id: UUID | None = Field(
        None, description="The printer's id.", examples=[PRINTER_ID_EXAMPLE], json_schema_extra=A_PRINTER
    )
    printer: Name | None = Field(
        None, description=NAMED_PRINTER, examples=["Kitchen 2"], json_schema_extra=A_PRINTER_SAID
    )

    @model_validator(mode="after")
    def _named(self):
        if self.printer_id is None and self.printer is None:
            raise ValueError(str(SAY_WHICH_PRINTER))
        return self


class PrinterTestIn(PrinterRefIn):
    encoding_probe: bool = Field(
        False,
        title=gettext_noop("Lettered test"),
        description="Print the lettered test instead of the test page: one line per character set (A to E), for the "
        "person to say which shows «€» right. Not for the system printer.",
        examples=[True],
    )


class PrinterUpdateIn(PrinterRefIn):
    name: Name | None = Field(None, description="Its new name.", examples=["Front desk"])
    kind: PrinterKind | None = Field(None, description="Its new connection.", examples=["network"])
    address: _text(255) | None = Field(
        None, description="Its new address (see printing.printer.create).", examples=["192.168.1.60"]
    )
    port: int | None = Field(None, description="Its new port (network only).", examples=[9100])
    paper_width: PaperWidth | None = Field(None, description="Its new paper: 80 or 58 mm.", examples=[58])
    usage: Usage | None = Field(None, description="Its new function.", examples=["bar"])
    is_active: bool | None = Field(None, description="Activate (true) or deactivate (false) it.", examples=[False])
    print_mode: PrintMode | None = Field(None, description="Its new print mode.", examples=["text"])
    graphic_command: GraphicCommand | None = Field(None, description="Its new graphic command.", examples=["column"])
    encoding: Encoding | None = Field(
        None,
        description="Its new character set; its code table stays as it was unless it is sent too.",
        examples=["cp850"],
    )
    code_table: int | None = Field(
        None, description="Its new code table; null selects none. Sent only to change it.", examples=[2]
    )
    auto_cut: bool | None = Field(None, description="Cut the paper at the end (true) or not (false).", examples=[True])

    @model_validator(mode="after")
    def _changes(self):
        if all(getattr(self, field) is None for field in CHANGES) and "code_table" not in self.model_fields_set:
            raise ValueError(str(NOTHING_TO_CHANGE))
        return self


class PrinterListIn(PageIn):
    search: str | None = Field(
        None, max_length=100, description="Part of the printer's name or address.", examples=["kitchen"]
    )
    usage: Usage | None = Field(None, description="Only the printers of this function.", examples=["kitchen"])
    kind: PrinterKind | None = Field(None, description="Only the printers of this connection.", examples=["network"])
    is_active: bool | None = Field(None, description="Only active (or inactive) printers.", examples=[True])
    sort: Literal["name", "usage", "kind", "created_at"] = Field("name", description="Order by.", examples=["name"])
    dir: SortDir = Field("asc", description="Ascending or descending.", examples=["asc"])


class PrinterOut(Schema):
    id: UUID = Field(description="The printer's id.")
    name: str = Field(description="Its name.")
    kind: PrinterKind = Field(description="Its connection.")
    address: str = Field(description="Its address (empty for the system printer).")
    port: int | None = Field(description="Its port (network only).")
    paper_width: PaperWidth = Field(description="Its paper, 80 or 58 mm.")
    usage: Usage = Field(description="What it prints.")
    is_active: bool = Field(description="It takes jobs.")
    print_mode: PrintMode = Field(description="How the ERPlora app prints on it: graphic or text.")
    graphic_command: GraphicCommand = Field(description="The command that draws the image in graphic mode.")
    encoding: Encoding = Field(description="The character set of its text.")
    code_table: int | None = Field(description="The code table the app selects before the text; null: none.")
    auto_cut: bool = Field(description="It cuts the paper at the end.")
    target: str = Field(
        description="The printer id the ERPlora app's print commands take: network:<ip>:<port>, bluetooth:<mac>, "
        "usb:<queue> or system."
    )
    oldest_pending_at: datetime | None = Field(description="When its oldest waiting job was queued.")
    state: PrinterState = Field(
        description="ready; waiting (a job queued for over a minute); failing (its last attempt failed); inactive."
    )
    pending: int = Field(description="Its jobs waiting in the queue.")
    last_printed_at: datetime | None = Field(description="When it last printed.")
    last_failed_at: datetime | None = Field(description="When it last failed.")
    last_error: str = Field(description="Its last error, as the device said it.")
    last_error_text: str = Field(description="The same error in the reader's words.")
    created_at: datetime = Field(description="When it was added.")


class PrinterStatusOut(Schema):
    printer: PrinterOut = Field(description="The printer, with its state.")
    is_default: bool = Field(description="It is the printer of its function in the settings.")
    pending: int = Field(description="Its jobs waiting in the queue.")
    oldest_pending_at: datetime | None = Field(description="When the oldest of them was queued.")
    sent: int = Field(description="Its jobs sent to a device and not confirmed yet.")
    failed: int = Field(description="Its failed jobs, waiting to be retried or cancelled.")
    unknown: int = Field(
        description="Its unknown jobs: nobody knows whether they printed (the printer cut off halfway, or the "
        "device did not answer in time); they wait for a person to print them again or cancel them."
    )


class PrinterNameIn(Closed):
    printer: Name | None = Field(None, description=NAMED_PRINTER)


class PrinterNameOut(Schema):
    id: UUID | None = Field(description="The printer's id; null when none was named.")
    name: str | None = Field(description="Its name.")


class PrinterSheetIn(Closed):
    content_base64: str = Field(title=gettext_noop("Test sheet"),
        min_length=1,
        max_length=FILE_UPLOAD_BASE64_MAX,
        description="The photo of the printer's configuration sheet, as the device took it, in base64.",
        examples=["/9j/4AAQSkZJRgABAQEASABIAAD"],
    )


class PrinterSheetOut(Schema):
    mode: Literal["ap", "sta", ""] = Field(
        description="`ap`: the printer gives out its own network; `sta`: it joins a router's WiFi; empty: not said.",
        examples=["ap"],
    )
    ssid: str = Field(
        description="The network the printer gives out; empty when the sheet does not say it.",
        examples=["Printer_5A3C"],
    )
    password: str = Field(
        description="That network's key; empty when it has none or the sheet hides it.", examples=["12345678"]
    )
    address: str = Field(
        description="The printer's address on its own network; empty when the sheet does not say it.",
        examples=["192.168.123.1"],
    )
    failure: Literal["", "quota", "unavailable", "unreadable", "too_large"] = Field(
        description="Why the sheet was not read: the month's messages are used up, the assistant did not answer, "
        "nothing of a printer's sheet was found, or the photo is too large; empty when it was read."
    )
