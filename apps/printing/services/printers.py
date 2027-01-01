"""Printers (PRINTING-F03, F04): a printer of the business is added and changed by its name, with a connection
the app understands; one that leaves takes no queued job with it."""

import ipaddress
import re

from django.db import IntegrityError
from django.db.models.functions import Lower
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload
from live.operations import atomic, operation
from live.outbox import record_event

from apps.printing import events, sheet
from apps.printing.models import GENERIC_CODE_TABLES, MAX_CODE_TABLE, Printer, PrintJob, Settings
from apps.printing.queries.job_printer import job_printer
from apps.printing.queries.jobs import actor
from apps.printing.queries.printers import find_printer, printer_row
from apps.printing.queries.settings import DEFAULT_FIELDS, current_settings
from apps.printing.schemas.printers import PrinterIn, PrinterOut, PrinterSheetIn, PrinterSheetOut, PrinterUpdateIn
from apps.printing.services.writes import _queued
from base.files.create import decoded

DEFAULT_PORT = 9100
#: The fields a change may set to null: a port that goes with the network, a code table that selects none.
NULLABLE = ("port", "code_table")

PRINTER_EXISTS = _("There is already a printer with that name.")
BAD_HOST = _("Type a valid IP or network name (for example 192.168.1.100).")
BAD_PORT = _("The port goes from 1 to 65535.")
PORT_ONLY_NETWORK = _("Only a network printer has a port.")
BAD_MAC = _("Type the MAC as AA:BB:CC:DD:EE:FF.")
BAD_QUEUE = _("Type the print queue's name as the system gives it (no spaces, slashes or #).")
SYSTEM_NO_ADDRESS = _("The system printer is the computer's own: it has no address.")
SYSTEM_RECEIPTS = _("The system printer prints A4 pages: give it the Receipt role.")
BAD_CODE_TABLE = _("The code table goes from 0 to 255.")

_HOSTNAME = re.compile(r"^(?=.{1,253}$)[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$")
_MAC = re.compile(r"^[0-9A-Fa-f]{1,2}([:-])[0-9A-Fa-f]{1,2}(\1[0-9A-Fa-f]{1,2}){4}$")
_QUEUE_FORBIDDEN = re.compile(r"[ \t/#\x00-\x1f\x7f]")
#: The longest OS print queue name the app accepts (``CUPS_MAX_QUEUE_NAME``).
MAX_QUEUE_NAME = 127


def _host_ok(host: str) -> bool:
    try:
        ipaddress.ip_address(host)
    except ValueError:
        # A name whose last part is only digits reads as an IP (the URL standard, RFC 3696): «300.1.1.1» is a
        # mistyped IP, never a network name.
        return bool(_HOSTNAME.match(host)) and not host.rsplit(".", 1)[-1].isdigit()
    return True


def _normalize_mac(mac: str) -> str:
    return ":".join(part.zfill(2) for part in re.split(r"[:-]", mac.upper()))


def _connection(kind: str, address: str, port: int | None, usage: str) -> tuple[str, int | None]:  # noqa: C901
    """The address and port a printer of ``kind`` keeps, normalized; a 422 at the field that is wrong.

    The rules are the app's (``discovery::parse_print_target``): a network printer is ``<ip>:<port>``, a
    Bluetooth one a MAC, a USB one the name of an OS print queue; the system printer has none.
    """
    address = address.strip()
    if kind == Printer.Kind.NETWORK:
        if not _host_ok(address):
            raise InvalidPayload(str(BAD_HOST), fields={"address": str(BAD_HOST)})
        port = DEFAULT_PORT if port is None else port
        if not 1 <= port <= 65535:
            raise InvalidPayload(str(BAD_PORT), fields={"port": str(BAD_PORT)})
        return address, port
    if port is not None:
        raise InvalidPayload(str(PORT_ONLY_NETWORK), fields={"port": str(PORT_ONLY_NETWORK)})
    if kind == Printer.Kind.BLUETOOTH:
        if not _MAC.match(address):
            raise InvalidPayload(str(BAD_MAC), fields={"address": str(BAD_MAC)})
        return _normalize_mac(address), None
    if kind == Printer.Kind.USB:
        if not address or address.startswith("-") or len(address.encode()) > MAX_QUEUE_NAME or _QUEUE_FORBIDDEN.search(address):
            raise InvalidPayload(str(BAD_QUEUE), fields={"address": str(BAD_QUEUE)})
        return address, None
    if address:
        raise InvalidPayload(str(SYSTEM_NO_ADDRESS), fields={"address": str(SYSTEM_NO_ADDRESS)})
    if usage != "receipt":
        raise InvalidPayload(str(SYSTEM_RECEIPTS), fields={"usage": str(SYSTEM_RECEIPTS)})
    return "", None


def _code_table(table: int | None) -> int | None:
    """``table`` when ``ESC t n`` can send it (one byte, or none); a 422 at its field otherwise."""
    if table is not None and not 0 <= table <= MAX_CODE_TABLE:
        raise InvalidPayload(str(BAD_CODE_TABLE), fields={"code_table": str(BAD_CODE_TABLE)})
    return table


def _name_taken(name: str, *, but: Printer | None = None) -> bool:
    others = Printer.objects.annotate(lowered=Lower("name")).filter(lowered=name.lower())
    if but is not None:
        others = others.exclude(pk=but.pk)
    return others.exists()


def _refuse_taken_name() -> Conflict:
    return Conflict(str(PRINTER_EXISTS), code="printing.printer_exists", fields={"name": str(PRINTER_EXISTS)})


@operation(
    "printing.printer.create",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="printing.manage_settings",
    input=PrinterIn,
    output=PrinterOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "add a new printer called Kitchen 2 on 192.168.1.50",
                "add a receipt printer",
                "connect a bluetooth printer for labels",
            ),
            "es": (
                "añade una impresora nueva llamada Cocina 2 con la IP 192.168.1.50",
                "da de alta una impresora de tickets para la caja",
                "conecta una impresora bluetooth para etiquetas",
            ),
        },
        "description": "Add a printer of the business: its name (Till, Kitchen), its connection (network with its IP and "
        "port 9100, bluetooth with its MAC, usb with the name of the computer's print queue, or system for the "
        "computer's A4 printer), the width of its roll (80 or 58 mm) and what it prints (receipt, kitchen, bar or "
        "label). Its print profile, how the ERPlora app prints on it, comes as a new printer's (graphic mode with the "
        "raster command, the cp858 character set with code table 19, cutting at the end) unless it is said: a character "
        "set said without its table takes the generic table of that set. Two printers never share a name.",
        "risk": "normal",
    },
)
def create_printer(ctx: OperationContext, data: PrinterIn) -> dict:
    """Adds a printer of the business with its name, connection, paper width and function; two printers never share a
    name. The connection is network (IP, port 9100 by default), bluetooth (MAC), usb (the computer's print queue) or
    system (the computer's A4 printer). Its print profile, how the ERPlora app prints on it, defaults to graphic mode
    with the raster command, the cp858 character set with code table 19 and cutting at the end; a character set sent
    without its code table takes the generic table of that set."""
    address, port = _connection(data.kind, data.address, data.port, data.usage)
    said = "code_table" in data.model_fields_set
    code_table = _code_table(data.code_table if said else GENERIC_CODE_TABLES[data.encoding])
    if _name_taken(data.name):
        raise _refuse_taken_name()
    try:
        with atomic():
            printer = Printer.objects.create(
                name=data.name,
                kind=data.kind,
                address=address,
                port=port,
                paper_width=data.paper_width,
                usage=data.usage,
                is_active=data.is_active,
                print_mode=data.print_mode,
                graphic_command=data.graphic_command,
                encoding=data.encoding,
                code_table=code_table,
                auto_cut=data.auto_cut,
                created_by=actor(ctx),
            )
    except IntegrityError:
        raise _refuse_taken_name() from None
    record_event(ctx, events.PRINTER_CREATED, {"id": str(printer.id)})
    return printer_row(printer)


@operation(
    "printing.printer.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="printing.manage_settings",
    input=PrinterUpdateIn,
    output=PrinterOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "change the IP, the paper and the name of the Caja 2 printer",
                "rename the Till printer to Front desk",
                "switch the kitchen printer to 58 mm paper",
                "deactivate the old bar printer",
                "put the kitchen printer in text mode with the cp850 character set",
            ),
            "es": (
                "cambia la IP, el papel y el nombre de la impresora Caja 2",
                "renombra la impresora de la caja como Recepción",
                "pon la impresora de cocina con papel de 58 mm",
                "desactiva la impresora de la barra",
                "pon la impresora de cocina en modo texto con el juego de caracteres cp850",
            ),
        },
        "description": "Change a printer, named by its name or id: its name, connection, address, port, paper or "
        "function, its print profile (print mode, graphic command, character set, code table, automatic cut), or "
        "deactivate it (it takes no new jobs) and activate it again. What is not sent stays as it was, the code table "
        "too when the character set changes: send both to change both. A printer is never deleted. A printer that "
        "changes function stops being the chosen one of its old function.",
        "risk": "normal",
        "check": "printing.printer.find",
    },
)
def update_printer(ctx: OperationContext, data: PrinterUpdateIn) -> dict:
    """Changes a printer, named by its id or name: its name, connection, paper, function or print profile; or
    deactivates it and activates it again. What is not sent stays as it was, the code table too when the character
    set changes: send both to change both. A printer is never deleted: a deactivated one takes no new jobs. One that
    changes function stops being the chosen printer of its old function, and the waiting jobs it can no longer print
    go to the printer of their function."""
    printer = find_printer(data.printer_id, data.printer, lock=True)
    sent = data.model_dump(exclude_unset=True, exclude={"printer_id", "printer"})
    kind = sent.get("kind") or printer.kind
    usage = sent.get("usage") or printer.usage
    if {"kind", "address", "port", "usage"} & set(sent):
        address = sent.get("address", printer.address)
        port = sent["port"] if "port" in sent else (printer.port if kind == Printer.Kind.NETWORK else None)
        if kind == Printer.Kind.SYSTEM and "address" not in sent:
            address = ""
        sent["address"], sent["port"] = _connection(kind, address, port, usage)
    if sent.get("name") is not None and _name_taken(sent["name"], but=printer):
        raise _refuse_taken_name()
    _code_table(sent.get("code_table"))
    changes = {field: value for field, value in sent.items() if value is not None or field in NULLABLE}
    changes = {field: value for field, value in changes.items() if getattr(printer, field) != value}
    if not changes:
        return printer_row(printer)
    old_usage = printer.usage
    for field, value in changes.items():
        setattr(printer, field, value)
    try:
        with atomic():
            printer.save(update_fields=[*changes, "updated_at"])
    except IntegrityError:
        raise _refuse_taken_name() from None
    if "usage" in changes:
        # It no longer prints its old function: it cannot stay the chosen printer of it.
        Settings.objects.filter(**{DEFAULT_FIELDS[old_usage]: printer}).update(
            **{DEFAULT_FIELDS[old_usage]: None}, updated_by=actor(ctx), updated_at=timezone.now()
        )
    if {"is_active", "usage", "kind"} & set(changes):
        _release_queue(ctx, printer, usage_changed="usage" in changes)
    record_event(ctx, events.PRINTER_UPDATED, {"id": str(printer.id), "fields": sorted(changes)})
    return printer_row(printer)



@operation(
    "printing.printer.read_sheet",
    kind="command",
    permission="printing.manage_settings",
    input=PrinterSheetIn,
    output=PrinterSheetOut,
    ai={
        "description": "Not an assistant tool: «Set up my network printer» reads the photo of a WiFi printer's "
        "configuration sheet with it (PRINTING-F27).",
        "risk": "normal",
        # Done with the sheet's photo in hand, in the set-up window: never by an automation, which has neither.
        "in_person": True,
    },
    database=False,
)
def read_sheet(ctx: OperationContext, data: PrinterSheetIn) -> dict:
    """Reads the photo of a WiFi printer's configuration sheet and answers the network the printer gives out, its key
    and its address. Used while setting up a network printer, to check those data before saving it; nothing of the
    photo is kept, and failure gives why the sheet was not read."""
    return sheet.read(ctx.scope.key, decoded(data.content_base64))

def _release_queue(ctx: OperationContext, printer: Printer, *, usage_changed: bool) -> None:
    """Its queued jobs it can no longer print go to the printer of their function now, or wait for one."""
    settings = current_settings()
    for job in PrintJob.objects.select_for_update().filter(printer=printer, status=PrintJob.Status.PENDING):
        keeps = printer.is_active and printer.format == job.format and not (usage_changed and printer.usage != job.usage)
        if keeps:
            continue
        job.printer = job_printer(job.usage, job.format, settings)
        job.save(update_fields=["printer"])
        _queued(ctx, job)
