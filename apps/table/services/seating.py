"""Seating a party, closing its check by hand and moving it to another table (TABLE-F10, F15, F21, F28, F32)."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.sale.models.orders import Order
from apps.table import events
from apps.table.models import SessionMove, TableSession
from apps.table.queries.sessions import session_out
from apps.table.schemas.sessions import SessionCloseIn, SessionOpenIn, SessionOut, SessionTransferIn
from apps.table.services.writes import (
    BILL_MISMATCH,
    WHOSE_PARTY,
    S,
    _bring_order,
    _event,
    _open_session,
    _parked_holding,
    _party_customer,
    _party_hold,
    _party_of,
    _put_customer,
    _release,
    _reseat,
    _seat_at,
    _seatable_table,
    _seating_holds,
    _stamp,
    actor_id,
    actor_label,
    call_app,
    retitle,
    title,
)

BILL_OPEN = _(
    "This table's bill is still open in Sales: charge it, move it to another table or delete it from the till."
)


@operation(
    "table.session.open",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.add_session",
    input=SessionOpenIn,
    output=SessionOut,
    expose_api=True,
    ai={
        "description": "Seat a party at a free or reserved table («seat 3 at table 4»): its check opens in Sales titled "
        "with the table. Use this, not sale.order.open, whenever people sit at a table: that one opens a check no "
        "table holds. Without guests, the reservation's or the table's seats. Optionally bring an open check of Sales "
        "to the table (its order_id, from sale.order.list), and put a customer (by name or phone) on the check. A "
        "parked check of Sales brought here sits again as it was, with its guests, waiter and opening time. " + WHOSE_PARTY,
        "risk": "normal",
        "check": ("table.table.find", "table.session.customer"),
        # Done by the waiter with the party in front, never by an automation (TABLE-F10).
        "in_person": True,
        "asks": {
            "en": (
                "seat 3 at table 4",
                "a party of two just sat down at table 7",
                "put Ana's check on table 4",
            ),
            "es": (
                "sienta a tres en la mesa 4",
                "han llegado dos para la mesa 7",
                "abre la mesa 5 para cuatro",
            ),
        },
    },
)
def open_session(ctx: OperationContext, data: SessionOpenIn) -> dict:
    """Seats a party at a free or reserved table and opens its check in Sales, titled with the table; unlike
    sale.order.open, the table holds the check. Without guests_count it takes the reservation's guests or else the
    table's seats, and order_id brings an open or parked check of Sales to the table instead of a new one; at a table
    its reservations show as Reserved, reservation_id says whose party it is and walk_in that it has none."""
    if data.order_id is not None and (parked := _parked_holding(data.order_id)) is not None:
        return _reseat(ctx, parked, data)
    now = timezone.now()
    table = _seatable_table(data.table_id, data.table, data.zone)
    spent = _seating_holds(table, now, data)
    hold = _party_hold(spent)
    guests = data.guests_count or (hold.party_size if hold else table.capacity)
    if data.order_id is not None:
        _bring_order(ctx, data.order_id, table)
        order_id = data.order_id
    else:
        order_id = call_app(ctx, "sale.order.open", {"label": title(ctx, table), "source": data.source}).id
    session = TableSession(
        table=table,
        order_id=order_id,
        guests_count=guests,
        notes=data.notes,
        waiter_id=actor_id(ctx),
        waiter_name=actor_label(ctx),
        opened_at=now,
    )
    _stamp(session, ctx, created=True)
    session.save()
    _seat_at(session, table, SessionMove.Reason.OPENED, now, spent)
    if data.customer_id or data.customer:
        _put_customer(ctx, order_id, data.customer_id, data.customer)
    else:
        _party_customer(ctx, order_id, hold)
    _event(
        ctx, events.SESSION_OPENED, session, order_id=str(order_id), guests_count=guests, reservation_id=_party_of(data)
    )
    return session_out(session)


@operation(
    "table.session.close",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.change_session",
    input=SessionCloseIn,
    output=SessionOut,
    expose_api=True,
    ai={
        "description": "Close a table's check by hand and free the table if nothing else sits there. A check with "
        "something ordered still open in Sales is refused (charge it, move it or delete it first); an empty one is "
        "voided in Sales.",
        "risk": "high",
        "check": "table.session.get",
        "asks": {
            "en": (
                "close table 4, they've left",
                "free table 2, they didn't order anything",
                "table 9 is done, close it",
            ),
            "es": (
                "cierra la mesa 4, ya se han ido",
                "libera la mesa 2, que no pidieron nada",
                "la 9 ya ha terminado, ciérrala",
            ),
        },
    },
)
def close_session(ctx: OperationContext, data: SessionCloseIn) -> dict:
    """Closes a table's check by hand and frees the table when nothing else sits there. A check with lines still open in
    Sales is refused until they are charged, moved or deleted; an empty check is voided in Sales."""
    session = _open_session(data)
    if data.order_id is not None and data.order_id != session.order_id:
        raise Conflict(str(BILL_MISMATCH), code="table.session_bill_mismatch")
    if session.order_id is not None:
        order = Order.objects.select_for_update().filter(pk=session.order_id).first()
        if order is not None and order.status == Order.Status.OPEN:
            if order.lines.live().exists():
                raise Conflict(str(BILL_OPEN), code="table.session_bill_open")
            # An empty check (no lines, no charges): Sales lets whoever builds checks void it, so the
            # waiter closes the table without a manager. Always with the caller's own session: Tables
            # never widens anybody's permissions.
            call_app(ctx, "sale.order.void", {"order_id": str(order.pk)})
    now = timezone.now()
    session.status, session.closed_at = S.CLOSED, now
    if data.notes:
        session.notes = (
            f"{session.notes}\n{data.notes}" if session.notes else data.notes
        )
    _stamp(session, ctx)
    session.save()
    _release(session, SessionMove.Release.CLOSED, now)
    _event(
        ctx,
        events.SESSION_CLOSED,
        session,
        order_id=str(session.order_id) if session.order_id else None,
    )
    return session_out(session)


@operation(
    "table.session.transfer",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="table.transfer_session",
    input=SessionTransferIn,
    output=SessionOut,
    expose_api=True,
    ai={
        "description": "Move a table's check to a free or reserved table («move table 4 to 6»): same check of Sales "
        "(retitled), guests, waiter and notes; the old table frees if nothing else sits there. Use this, not "
        "sale.order.set_label: retitling a check moves nobody. Both tables go by their number (and zone); at a table "
        "with two checks, the check's id comes from table.table.get. " + WHOSE_PARTY,
        "risk": "high",
        "check": ("table.session.get", "table.session.destination"),
        "asks": {
            "en": (
                "move table 4 to 6",
                "they want to sit outside, take their check to table 12",
                "transfer table 3's check to table 10",
            ),
            "es": (
                "pasa la mesa 4 a la 6",
                "los de la 3 se mudan a la mesa 10",
                "se quieren ir fuera, llévate su cuenta a la mesa 12",
            ),
        },
    },
)
def transfer_session(ctx: OperationContext, data: SessionTransferIn) -> dict:
    """Moves a table's check to another free or reserved table with its check of Sales (retitled), guests, waiter and
    notes. The old table frees if nothing else sits there, and renaming the check with sale.order.set_label moves
    nobody; at a table its reservations show as Reserved, reservation_id says whose party it is and walk_in that it has
    none."""
    source = _open_session(data)
    now = timezone.now()
    target = _seatable_table(data.to_table_id, data.to_table, data.to_zone)
    order_id = source.order_id
    source.status, source.closed_at, source.order_id = S.TRANSFERRED, now, None
    _stamp(source, ctx)
    source.save()
    _release(source, SessionMove.Release.TRANSFERRED, now)
    moved = TableSession(
        table=target,
        order_id=order_id,
        guests_count=source.guests_count,
        notes=source.notes,
        waiter_id=source.waiter_id,
        waiter_name=source.waiter_name,
        opened_at=source.opened_at,
        transferred_from=source,
    )
    _stamp(moved, ctx, created=True)
    moved.save()
    spent = _seating_holds(target, now, data)
    hold = _party_hold(spent)
    _seat_at(moved, target, SessionMove.Reason.TRANSFERRED, now, spent)
    retitle(ctx, order_id, target)
    _party_customer(ctx, order_id, hold)
    _event(
        ctx,
        events.SESSION_TRANSFERRED,
        moved,
        from_id=str(source.pk),
        from_table_id=str(source.table_id),
        order_id=str(order_id) if order_id else None,
        reservation_id=_party_of(data),
    )
    return session_out(moved)
