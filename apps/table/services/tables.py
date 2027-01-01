"""The tables of the room and their place on the plan (TABLE-F02 to F05, F07)."""

from functools import partial
from uuid import UUID

from django.db import IntegrityError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.confirm import Confirm
from live.context import OperationContext
from live.errors import Conflict
from live.operations import atomic, operation
from live.outbox import record_event

from apps.table import events
from apps.table.models import BOX, Hold, Table, TableSession, Zone
from apps.table.queries.lookups import find_table, find_zone
from apps.table.queries.floor import live_sessions, table_out
from apps.table.schemas.fields import DeletedOut
from apps.table.schemas.tables import TableBulkIn, TableIn, TableMoveIn, TablePatchIn, TableRefIn
from apps.table.schemas.floor import TableOut, TablesOut
from apps.table.services.attempts import table_before
from apps.table.services.writes import _stamp, settle
from base.cards import card_order
from base.attempts import attempt_of, saved_once

#: The free spots of a new table on the plan: a grid of 88 px cells, five a row, 16 px from the edge.
GAP = 16
CELL = BOX + GAP
COLS = 5

#: What the assistant's card says of a table without its number, as the window that adds one is titled.
NEW_TABLE = _("New table")
NUMBER_TAKEN = _("There is already a table with that number in this zone.")
NUMBERS_TAKEN = _("These numbers are already taken in this zone: %(numbers)s.")
TABLE_HAS_OPEN_SESSION = _(
    "That table has an open check. Close it or move it before deleting the table."
)


def _zone_of(zone_id: UUID | None, said: str | None) -> Zone | None:
    if zone_id is None and not said:
        return None
    return find_zone(zone_id, said)


def _number_taken(number: str, zone: Zone | None, *, except_id=None) -> bool:
    rows = Table.objects.filter(
        is_deleted=False, zone=zone, number__iexact=number.strip()
    )
    return rows.exclude(pk=except_id).exists() if except_id else rows.exists()


def _next_number(zone: Zone | None) -> str:
    """The first free number of the zone, from its count of tables plus one."""
    numbers = {
        n.strip().lower()
        for n in Table.objects.filter(is_deleted=False, zone=zone).values_list(
            "number", flat=True
        )
    }
    candidate = len(numbers) + 1
    while str(candidate) in numbers:
        candidate += 1
    return str(candidate)


def _boxes(zone: Zone | None) -> list[tuple[int, int, int, int]]:
    rows = Table.objects.filter(is_deleted=False, zone=zone).values_list(
        "position_x", "position_y", "width", "height"
    )
    return list(rows)


def _free_spot(
    boxes: list[tuple[int, int, int, int]], width: int, height: int
) -> tuple[int, int]:
    """The first cell of the zone's grid where a ``width`` × ``height`` box covers no table."""
    index = 0
    while True:
        x, y = GAP + (index % COLS) * CELL, GAP + (index // COLS) * CELL
        if not any(
            x < bx + bw and bx < x + width and y < by + bh and by < y + height
            for bx, by, bw, bh in boxes
        ):
            return x, y
        index += 1


def _save_unique(row) -> None:
    """Saves a table; the database's unique number is the net under two creations at once."""
    try:
        with atomic():
            row.save()
    except IntegrityError:
        raise Conflict(str(NUMBER_TAKEN), code="table.number_taken", fields={"number": str(NUMBER_TAKEN)}) from None


def _save_new(table: Table) -> None:
    if _number_taken(table.number, table.zone):
        raise Conflict(str(NUMBER_TAKEN), code="table.number_taken", fields={"number": str(NUMBER_TAKEN)})
    _save_unique(table)


@operation(
    "table.table.create",
    kind="command",
    permission="table.add_table",
    input=TableIn,
    output=TableOut,
    expose_api=True,
    confirm=Confirm(
        check="table.zone.find",
        summary=card_order.unnamed("table.table.create", NEW_TABLE, "number", "name"),
    ),
)
def create_table(ctx: OperationContext, data: TableIn) -> dict:
    """Adds one table to a zone, named by the zone's id or name; square and for 4 unless told otherwise. Without a
    number it takes the zone's first free one and without a position the first free spot of the plan;
    table.table.bulk_create adds many at once."""
    before = partial(table_before, data)
    already = before()
    if already is not None:
        return table_out(already, ctx.scope)
    zone = _zone_of(data.zone_id, data.zone)
    width, height = data.width or BOX, data.height or BOX
    x, y = data.position_x, data.position_y
    if x is None or y is None:
        x, y = _free_spot(_boxes(zone), width, height)
    table = Table(
        zone=zone,
        number=data.number or _next_number(zone),
        name=data.name,
        capacity=data.capacity,
        shape=data.shape,
        position_x=x,
        position_y=y,
        width=width,
        height=height,
        **attempt_of(data),
    )
    _stamp(table, ctx, created=True)
    table, added = saved_once(table, before, _save_new)
    if added:
        record_event(ctx, events.TABLE_CREATED, {"id": str(table.pk)})
    return table_out(table, ctx.scope)


@operation(
    "table.table.bulk_create",
    kind="command",
    permission="table.add_table",
    input=TableBulkIn,
    output=TablesOut,
    expose_api=True,
    confirm=Confirm(check="table.zone.find"),
)
def bulk_create_tables(ctx: OperationContext, data: TableBulkIn) -> dict:
    """Creates up to 100 tables in one zone at once, numbered from a first number with an optional prefix (T1…T12), with
    their seats and shape. They go in the first free spots of the plan; if any of the numbers is taken, none is
    created."""
    zone = find_zone(data.zone_id, data.zone, lock=True)
    numbers = [
        f"{data.prefix}{data.start_number + index}" for index in range(data.count)
    ]
    taken = [number for number in numbers if _number_taken(number, zone)]
    if taken:
        message = str(NUMBERS_TAKEN) % {"numbers": ", ".join(taken)}
        raise Conflict(message, code="table.number_taken", fields={"start_number": message})
    boxes = _boxes(zone)
    created = []
    for number in numbers:
        x, y = _free_spot(boxes, BOX, BOX)
        boxes.append((x, y, BOX, BOX))
        table = Table(
            zone=zone,
            number=number,
            capacity=data.capacity,
            shape=data.shape,
            position_x=x,
            position_y=y,
        )
        _stamp(table, ctx, created=True)
        _save_unique(table)
        created.append(table)
    record_event(
        ctx, events.TABLE_CREATED, {"ids": [str(table.pk) for table in created]}
    )
    return {"rows": [table_out(table, ctx.scope) for table in created]}


@operation(
    "table.table.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.change_table",
    input=TablePatchIn,
    output=TableOut,
    expose_api=True,
    confirm=Confirm(check=("table.table.get", "table.table.new_zone")),
)
def update_table(ctx: OperationContext, data: TablePatchIn) -> dict:
    """Changes a table, named by its id or its number: its number, name, seats, shape, zone, whether it is blocked (out
    of service) or active. Only the fields sent change; its place on the plan changes with table.table.move."""
    table = find_table(data.id, data.table, data.zone, lock=True)
    zone = table.zone
    if data.move_to_zone_id is not None or data.move_to_zone:
        zone = find_zone(data.move_to_zone_id, data.move_to_zone)
    number = data.number if data.number is not None else table.number
    if (number != table.number or zone != table.zone) and _number_taken(
        number, zone, except_id=table.pk
    ):
        raise Conflict(str(NUMBER_TAKEN), code="table.number_taken", fields={"number": str(NUMBER_TAKEN)})
    table.zone, table.number = zone, number
    for field in ("name", "capacity", "shape", "blocked", "is_active"):
        value = getattr(data, field)
        if value is not None:
            setattr(table, field, value)
    _stamp(table, ctx)
    _save_unique(table)
    record_event(ctx, events.TABLE_UPDATED, {"id": str(table.pk)})
    return table_out(table, ctx.scope)


@operation(
    "table.table.move",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.change_table",
    input=TableMoveIn,
    output=TableOut,
    expose_api=True,
)
def move_table(ctx: OperationContext, data: TableMoveIn) -> dict:
    """Places a table on its zone's floor plan, in pixels from the top-left corner, and optionally resizes its box. Its
    number, seats and zone change with table.table.update."""
    table = find_table(data.id, None, lock=True)
    table.position_x, table.position_y = data.position_x, data.position_y
    if data.width is not None:
        table.width = data.width
    if data.height is not None:
        table.height = data.height
    _stamp(table, ctx)
    table.save()
    record_event(ctx, events.TABLE_UPDATED, {"id": str(table.pk)})
    return table_out(table, ctx.scope)


@operation(
    "table.table.delete",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.delete_table",
    input=TableRefIn,
    output=DeletedOut,
    expose_api=True,
    confirm=Confirm(risk="high", check="table.table.get"),
)
def delete_table(ctx: OperationContext, data: TableRefIn) -> dict:
    """Deletes a table, named by its id or its number: it leaves the plan and the lists, its holds are released and its
    history of checks stays. A table with an open check is refused."""
    table = find_table(data.id, data.table, data.zone, lock=True)
    settle(TableSession.objects.filter(table=table))
    if live_sessions().filter(table=table).exists():
        raise Conflict(str(TABLE_HAS_OPEN_SESSION), code="table.table_has_open_session")
    now = timezone.now()
    table.is_deleted, table.is_active, table.deleted_at = True, False, now
    _stamp(table, ctx)
    table.save()
    table.holds.filter(status=Hold.Status.HELD).update(
        status=Hold.Status.RELEASED, label="", updated_at=now
    )
    record_event(ctx, events.TABLE_DELETED, {"id": str(table.pk)})
    return {"id": table.pk}
