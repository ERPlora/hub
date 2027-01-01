"""The printers a station may name (KITCHEN-F01, F02): the active printers of Printing that print receipt paper, read
with Printing's own list. Printing is no ``requires`` of Kitchen: while it is absent or off there is none to offer and
nothing to check, and a station keeps the printer it is given. They are read as the platform: whoever sets up the
stations may not see Printing's settings, and a station keeps nothing of a printer but its name.
"""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, system_context
from live.errors import AppInactive, InvalidPayload
from live.operations import UnknownOperation, get, operation

from apps.kitchen.schemas.stations import StationPrintersIn, StationPrintersOut

PRINTERS = "printing.printer.list"
#: Printing's connection of the computer's A4 printer: a kitchen sheet is receipt paper, which Printing never sends there.
A4 = "system"
#: The most Printing lists at once; a business has a handful of printers.
PAGE = 100

NOT_A_PRINTER = _(
    "Printing has no active printer called “%(name)s”. Choose one of these: %(printers)s; or leave it empty to "
    "print on the printer of its role."
)
NO_PRINTER = _("Printing has no active printer to choose. Leave it empty, or add the printer in Printing first.")


def station_printers(ctx: OperationContext) -> list[str] | None:
    """The names of the active receipt printers of Printing, A to Z as Printing lists them; ``None`` without it."""
    try:
        read = get(PRINTERS)
        page = read(system_context(ctx.scope), read.input.model_validate({"is_active": True, "limit": PAGE}))
    except (UnknownOperation, AppInactive):
        return None
    return [row.name for row in page.rows if row.kind != A4]


def station_printer(ctx: OperationContext, name: str) -> str:
    """The printer ``name`` names, as Printing writes it (``""``: the printer of its role). With Printing on, one
    it has no such printer to offer is refused under the field, with the ones it has; without it, kept as given."""
    name = name.strip()
    printers = station_printers(ctx) if name else None
    if printers is None:
        return name
    found = next((printer for printer in printers if printer.casefold() == name.casefold()), None)
    if found is None:
        message = str(NOT_A_PRINTER) % {"name": name, "printers": ", ".join(printers)} if printers else str(NO_PRINTER)
        raise InvalidPayload(message, code="kitchen.station_printer_unknown", fields={"printer_name": message})
    return found


@operation(
    "kitchen.station.printers",
    kind="query",
    permission="kitchen.manage_station",
    input=StationPrintersIn,
    output=StationPrintersOut,
    expose_api=True,
    not_for_models="system",
)
def list_station_printers(ctx: OperationContext, params: StationPrintersIn) -> dict:
    """Lists the printers a kitchen station can name: the active receipt printers of Printing, A to Z.

    Given a printer's name, it refuses one the business does not have; while Printing is off the list is empty and any
    name is kept."""
    if params.printer_name:
        station_printer(ctx, params.printer_name)
    return {"names": station_printers(ctx) or []}
