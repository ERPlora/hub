"""The steps every write of the table app shares: who acts, Sales and Customers reached by their operations in the same
transaction, closing the checks Sales already ended, finding the open check, seating a check at a table (a parked one
again) and ending its stretch there.
"""

import datetime as dt
import logging
from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, Conflict, OperationError
from live.operations import UnknownOperation, atomic, get
from live.outbox import record_event

from apps.customer.queries.orders import linked_customer_id
from apps.customer.queries.reads import find_customer
from apps.sale.models.orders import Order
from apps.table import events
from apps.table.models import ACTOR_MAX_LENGTH, Hold, SessionMove, Table, TableSession
from apps.table.queries.lookups import find_session, find_table, number_repeats
from apps.table.queries.sessions import check_label, order_is_open, session_out
from apps.table.queries.tables import seat_refusal
from apps.table.queries.floor import ended_orders, reserving_holds, table_label
from base.queries.catalog_images import business_language
from base.queries.people import acting_name

# The writes of the table app log under the package's name, whichever of its modules writes the line.
logger = logging.getLogger("apps.table.services")

S = TableSession.Status
#: The checks still alive: seated (open) or parked; Sales ending their check ends them.
LIVE = [S.OPEN, S.PARKED]

SESSION_NOT_ACTIVE = _(
    "That check is not open: it does not exist in this business, or it has already been closed, "
    "transferred, merged or parked."
)
#: What the assistant is told of every write that sits a party at a table.
WHOSE_PARTY = (
    "At a table a reservation shows Reserved, ask whose party it is: that reservation's (reservation_id, from the "
    "table's reservations in table.table.get) or nobody's (walk_in)."
)
BILL_MISMATCH = _("This table's bill has changed. Reload the list and try again.")
ORDER_NOT_OPEN = _("That check is no longer open in Sales.")
ORDER_ELSEWHERE = _("That check is already at table %(table)s.")
ORDER_PARKED = _("That check is parked: seat it again at a free table.")
SALE_UNAVAILABLE = _(
    "Sales is not available in this business: the table's check cannot be opened or changed."
)


def actor_label(ctx: OperationContext) -> str:
    """Who acts, as a colleague reads them (never by their address); the system's own label."""
    return acting_name(ctx)[:ACTOR_MAX_LENGTH]


def actor_id(ctx: OperationContext) -> str:
    who = ctx.actor
    if who is None:
        return ""
    pk = getattr(who, "pk", None)
    return str(pk if pk is not None else who)[:64]


def _stamp(row, ctx: OperationContext, *, created: bool = False) -> None:
    row.updated_by = actor_label(ctx)
    if created:
        row.created_by = row.updated_by


def call_app(ctx: OperationContext, name: str, data: dict):
    """Runs another app's operation ``name`` with the caller's session, in this transaction."""
    try:
        op = get(name)
    except UnknownOperation:
        raise Conflict(str(SALE_UNAVAILABLE), code="table.sale_unavailable") from None
    try:
        return op(ctx, op.input.model_validate(data))
    except AppInactive:
        raise Conflict(str(SALE_UNAVAILABLE), code="table.sale_unavailable") from None


def _titled(name: str) -> str:
    return (gettext("Table %(number)s") % {"number": name})[: Order._meta.get_field("label").max_length]


def title(ctx: OperationContext, table: Table) -> str:
    """The title of a table's check in Sales («Table 4», «Mesa 4»), with its zone when another one has the same number
    («Table 4 (Terrace)»), in the business's language whoever acts: the whole team reads the same check, and the
    kitchen's paper copies it."""
    with translation.override(business_language(ctx)):
        return _titled(table_label(table) if number_repeats(table) else table.number)


def _is_its_title(ctx: OperationContext, label: str, table: Table) -> bool:
    """Whether ``table`` gave a check the title ``label``, with its zone or without it: another table may have got the
    same number, or lost it, since then."""
    with translation.override(business_language(ctx)):
        return label in (_titled(table.number), _titled(table_label(table)))


def retitle(ctx: OperationContext, order_id: UUID | None, table: Table) -> None:
    if order_is_open(order_id):
        call_app(
            ctx,
            "sale.order.set_label",
            {"order_id": str(order_id), "label": title(ctx, table)},
        )


def untitle(ctx: OperationContext, session: TableSession) -> None:
    """Takes from the check of Sales the title its table gave it, before it leaves the table; one a person wrote stays."""
    order = Order.objects.select_for_update().filter(pk=session.order_id, status=Order.Status.OPEN).first()
    if order is not None and _is_its_title(ctx, order.label, session.table):
        call_app(ctx, "sale.order.set_label", {"order_id": str(order.pk), "label": ""})


def settle(sessions) -> None:
    """Closes the open and parked checks of ``sessions`` whose check of Sales already ended (charged in
    full or voided), at the hour Sales closed it: what the reads already show. A parked one has no
    stretch at a table left to end; it stays without a table."""
    ending = list(
        sessions.filter(status__in=LIVE, is_deleted=False, order_id__in=ended_orders())
    )
    if not ending:
        return
    closed = dict(
        Order.objects.filter(pk__in=[s.order_id for s in ending]).values_list(
            "pk", "closed_at"
        )
    )
    for session in ending:
        at = closed.get(session.order_id) or timezone.now()
        session.status = S.CLOSED
        session.closed_at = at
        session.save(update_fields=["status", "closed_at", "updated_at"])
        _release(session, SessionMove.Release.CLOSED, at)


def _settled(session: TableSession) -> TableSession:
    settle(TableSession.objects.filter(pk=session.pk))
    session.refresh_from_db()
    return session


def _open_session(data, *, lock: bool = True) -> TableSession:
    """The check the input names, locked and still open; else 409 ``table.session_not_active``."""
    session = _settled(find_session(data.id, data.table, data.zone, lock=lock))
    if session.status != S.OPEN:
        raise Conflict(str(SESSION_NOT_ACTIVE), code="table.session_not_active")
    return session


def _seatable_table(table_id, said, zone_said) -> Table:
    """The table named, locked; refused, saying why, unless a check may sit there now."""
    table = find_table(table_id, said, zone_said, lock=True)
    settle(TableSession.objects.filter(table=table))
    if (reason := seat_refusal(table)) is not None:
        raise Conflict(str(reason), code="table.table_not_available")
    return table


def _party_of(data) -> str | None:
    """The reservation whose party sits, as the events of seating it carry it to Reservations."""
    return str(data.reservation_id) if data.reservation_id else None


def _seat_at(
    session: TableSession,
    table: Table,
    reason: str,
    now: dt.datetime,
    spent=None,
) -> None:
    """``spent``: the holds the party spends (``_seating_holds``); none when nobody new sits."""
    SessionMove.objects.create(
        session=session, table=table, assigned_at=now, assignment_reason=reason
    )
    if spent is not None:
        spent.update(status=Hold.Status.CONSUMED, spent_by=session, label="", updated_at=now)


def _release(session: TableSession, reason: str, now: dt.datetime) -> None:
    SessionMove.objects.filter(session=session, released_at__isnull=True).update(
        released_at=now, release_reason=reason
    )


def _seating_holds(table: Table, now: dt.datetime, party):
    """The holds a party sitting at ``table`` now spends: the ones already painting it Reserved (never a later
    one); when ``party`` (what the write was asked with) says it is a reservation's, only that reservation's (a later
    party's hold stays); when it has none, only the ones set aside by hand."""
    holds = reserving_holds(now).filter(table=table)
    if party.reservation_id is not None:
        holds = holds.filter(
            source=Hold.Source.RESERVATION, source_ref=str(party.reservation_id)
        )
    elif party.walk_in:
        holds = holds.exclude(source=Hold.Source.RESERVATION)
    return holds


def _party_hold(spent) -> Hold | None:
    """The hold of the party that sits, among the ``spent`` ones (``_seating_holds``), read before they are spent."""
    return spent.filter(party_size__gt=0).order_by("held_from", "id").first()


def _put_customer(ctx: OperationContext, order_id: UUID, customer_id: UUID | None, said: str | None) -> None:
    """Puts the customer on the table's check (Customers' link). If Customers refuses (no such card, several
    match, not allowed), the table is seated all the same and the check stays without one (TABLE-F32): the
    reply says so with its empty customer."""
    try:
        with atomic():
            customer = find_customer(ctx, customer_id, said)
            call_app(ctx, "customer.order.link", {"order_id": str(order_id), "customer_id": str(customer.pk)})
    except OperationError as refusal:
        logger.info("table: seated without the customer (%s)", refusal.code)


def _party_customer(ctx: OperationContext, order_id: UUID | None, hold: Hold | None) -> None:
    """A check with no customer takes the one of the reservation whose party sits (TABLE-F28), however it got to the
    table; one that has a customer keeps it."""
    if order_id is not None and hold is not None and hold.customer_id and linked_customer_id(order_id) is None:
        _put_customer(ctx, order_id, hold.customer_id, None)


def _event(ctx: OperationContext, name: str, session: TableSession, **more) -> None:
    payload = {
        "id": str(session.pk),
        "table_id": str(session.table_id) if session.table_id else None,
        **more,
    }
    record_event(ctx, name, payload)


def _bring_order(ctx: OperationContext, order_id: UUID, table: Table) -> None:
    """Checks the open check of Sales brought to ``table`` is open and at no other table, and retitles it.

    The check of Sales is locked first: two tables bringing it at once go in turn, and the second is told
    where it is (a 409, never the database's unique index as a 500)."""
    order = Order.objects.select_for_update().filter(pk=order_id).first()
    if order is None or order.status != Order.Status.OPEN:
        raise Conflict(str(ORDER_NOT_OPEN), code="table.order_not_open")
    holder = (
        TableSession.objects.filter(
            order_id=order_id, status__in=[S.OPEN, S.PARKED], is_deleted=False
        )
        .select_related("table", "table__zone")
        .first()
    )
    if holder is not None and holder.status == S.PARKED:
        raise Conflict(str(ORDER_PARKED), code="table.order_parked")
    if holder is not None:
        where = check_label(holder)
        raise Conflict(
            str(ORDER_ELSEWHERE) % {"table": where}, code="table.order_elsewhere"
        )
    retitle(ctx, order_id, table)


def _parked_holding(order_id: UUID) -> TableSession | None:
    """The parked table check that holds the check of Sales ``order_id``, locked; ``None`` when none does."""
    return (
        TableSession.objects.select_for_update()
        .filter(order_id=order_id, status=S.PARKED, is_deleted=False)
        .first()
    )


def _reseat(ctx: OperationContext, session: TableSession, data) -> dict:
    """Seats the parked ``session`` at the free table ``data`` names, with its guests, waiter and opening time; its
    check of Sales takes the table's title (TABLE-F24)."""
    if session.order_id is not None and not order_is_open(session.order_id):
        raise Conflict(str(ORDER_NOT_OPEN), code="table.order_not_open")
    now = timezone.now()
    table = _seatable_table(data.table_id, data.table, data.zone)
    session.status, session.table = S.OPEN, table
    _stamp(session, ctx)
    session.save()
    spent = _seating_holds(table, now, data)
    hold = _party_hold(spent)
    _seat_at(session, table, SessionMove.Reason.RESTORED, now, spent)
    retitle(ctx, session.order_id, table)
    _party_customer(ctx, session.order_id, hold)
    _event(ctx, events.SESSION_RESTORED, session, reservation_id=_party_of(data))
    return session_out(session)
