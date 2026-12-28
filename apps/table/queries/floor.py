"""The live floor: whether each table is occupied, blocked, reserved or available right now, and its row as
the plan paints it (``table.table.list``, ``table.table.get`` and the writes that answer with a table)."""

import datetime as dt
from collections import defaultdict

from django.db.models import (
    BooleanField,
    Case,
    CharField,
    Exists,
    ExpressionWrapper,
    F,
    OuterRef,
    Q,
    Subquery,
    Value,
    When,
)
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import Scope

from apps.customer.models import OrderLink
from apps.sale.models.orders import Order
from apps.table.models import Hold, Table, TableSession
from apps.table.queries.waiting_orders import waiting_tables
from base.business import business_zone

#: A reservation paints its table Reserved this long before it starts (WORKBOOK «Referencia adoptada»).
RESERVED_LEAD = dt.timedelta(minutes=60)
TABLE_LABEL = _("%(number)s (%(zone)s)")
NO_ZONE = _("no zone")
ENDED = [Order.Status.COMPLETED, Order.Status.VOIDED]


# --- The business's clock ------------------------------------------------------------------------


def end_of_today(now: dt.datetime) -> dt.datetime:
    """Midnight at the end of the business's today."""
    local = timezone.localtime(now, business_zone())
    tomorrow = local.date() + dt.timedelta(days=1)
    return dt.datetime.combine(tomorrow, dt.time.min, tzinfo=business_zone())


def shown_before(now: dt.datetime) -> dt.datetime:
    """The plan shows the reservations that start before this: today's, and those of the first hour after midnight,
    which reserve their table while it is still today. An open plan repaints the table by its own clock, so it needs
    them beforehand. In that first hour the ones of the next night stay out: only their time is painted, and it would
    read as tonight's."""
    return max(end_of_today(now), end_of_today(now - RESERVED_LEAD) + RESERVED_LEAD)


# --- Shared with services.py, inside the command's own transaction --------------------------------



def ended_orders():
    """The checks of Sales that are no longer open (charged in full, or voided)."""
    return Order.objects.filter(status__in=ENDED).values("pk")


def live_sessions():
    """The checks seated right now: open, not deleted, and whose check of Sales (if any) is still open."""
    return TableSession.objects.filter(
        status=TableSession.Status.OPEN, is_deleted=False
    ).exclude(order_id__in=ended_orders())


def reserving_holds(now: dt.datetime):
    """The live holds already within their window: they paint their table Reserved."""
    return Hold.objects.filter(
        status=Hold.Status.HELD, held_until__gt=now, held_from__lte=now + RESERVED_LEAD
    )


def tables_now(now: dt.datetime, scope: Scope):
    """The tables in use or not (never the deleted ones), each with its status right now: Occupied also while an order
    from its QR waits to be accepted (Online orders), whatever it was; once the order is decided, what Tables says. The
    list of tables shows one out of the service view as inactive, unless a check is still open at it."""
    return Table.objects.filter(is_deleted=False).annotate(
        occupied=Exists(live_sessions().filter(table=OuterRef("pk"))),
        reserving=Exists(reserving_holds(now).filter(table=OuterRef("pk"))),
        status_now=Case(
            When(Q(occupied=True) | Q(pk__in=waiting_tables(scope)), then=Value("occupied")),
            When(blocked=True, then=Value("blocked")),
            When(reserving=True, then=Value("reserved")),
            default=Value("available"),
            output_field=CharField(),
        ),
        serving=ExpressionWrapper(
            Q(is_active=True) & (Q(zone__isnull=True) | Q(zone__is_active=True)),
            output_field=BooleanField(),
        ),
        shown_now=Case(
            When(Q(serving=True) | Q(status_now="occupied"), then=F("status_now")),
            default=Value("inactive"),
            output_field=CharField(),
        ),
    )


def _bill():
    """What is left to charge on a check of Sales, the figure Open checks shows, read with the check itself."""
    return Subquery(Order.objects.filter(pk=OuterRef("order_id")).values("provisional_total")[:1])


def _server():
    """Who serves a check of Sales (its «Served by» at the till), read with the check itself; empty while nobody was
    chosen, when it is whoever seated it."""
    return Subquery(Order.objects.filter(pk=OuterRef("order_id")).values("staff_name")[:1])


def _bill_requested():
    """Whether the bill of a check of Sales was printed for the table, read with the check itself."""
    return Exists(Order.objects.filter(pk=OuterRef("order_id"), bill_printed_at__isnull=False))


def table_label(table: Table) -> str:
    return str(TABLE_LABEL) % {
        "number": table.number,
        "zone": table.zone.name if table.zone_id else NO_ZONE,
    }


def _customers(order_ids) -> dict:
    """``order_id`` → ``(customer_id, name)`` of the live cards linked to those checks of Sales."""
    links = OrderLink.objects.filter(
        order_id__in=[o for o in order_ids if o], customer__deleted_at__isnull=True
    )
    return {
        link.order_id: (link.customer_id, link.customer.name)
        for link in links.select_related("customer")
    }


# --- Rows ----------------------------------------------------------------------------------------



def table_rows(tables: list[Table], now: dt.datetime) -> list[dict]:
    """The rows of ``tables`` (annotated by ``tables_now``) with their live checks and their next hold."""
    ids = [table.pk for table in tables]
    checks = defaultdict(list)
    seated_now = live_sessions().filter(table_id__in=ids).annotate(
        bill=_bill(), bill_requested=_bill_requested(), server=_server()
    )
    for session in seated_now.order_by("opened_at", "id"):
        checks[session.table_id].append(session)
    customers = _customers([s.order_id for group in checks.values() for s in group])
    holds = {}
    shown = Hold.objects.filter(
        table_id__in=ids,
        status=Hold.Status.HELD,
        held_until__gt=now,
        held_from__lt=shown_before(now),
    )
    for hold in shown.order_by("held_from", "id"):
        holds.setdefault(hold.table_id, hold)
    waiting = defaultdict(list)
    for hold in reserving_holds(now).filter(table_id__in=ids, source=Hold.Source.RESERVATION).order_by("held_from", "id"):
        waiting[hold.table_id].append(_reservation_row(hold))
    out = []
    for table in tables:
        seated = checks.get(table.pk, [])
        hold = holds.get(table.pk)
        out.append(
            {
                "id": table.pk,
                "number": table.number,
                "label": table_label(table),
                "name": table.name,
                "capacity": table.capacity,
                "shape": table.shape,
                "status": table.status_now,
                "blocked": table.blocked,
                "is_active": table.is_active,
                "zone_id": table.zone_id,
                "zone_name": table.zone.name if table.zone_id else None,
                "in_service": table.serving,
                "shown_status": table.shown_now,
                "position_x": table.position_x,
                "position_y": table.position_y,
                "width": table.width,
                "height": table.height,
                **_seated_row(seated, customers),
                "hold": _hold_row(hold, now) if hold else None,
                "reservations": waiting.get(table.pk, []),
            }
        )
    return out


def _seated_row(seated: list[TableSession], customers: dict) -> dict:
    """What a table's live checks paint: its guests, since when, who serves it, the checks, the bill and whether it
    was asked for."""
    if not seated:
        return {"guests": None, "since": None, "waiter_name": "", "checks": [], "amount": None, "bill_requested": False}
    return {
        "guests": sum(s.guests_count for s in seated),
        "since": seated[0].opened_at,
        "waiter_name": seated[0].server or seated[0].waiter_name,
        "checks": [_check_row(s, customers) for s in seated],
        "amount": sum(s.bill or 0 for s in seated),
        "bill_requested": any(s.bill_requested for s in seated),
    }


def _check_row(session: TableSession, customers: dict) -> dict:
    customer_id, customer_name = customers.get(session.order_id, (None, None))
    return {
        "id": session.pk,
        "order_id": session.order_id,
        "guests_count": session.guests_count,
        "opened_at": session.opened_at,
        "waiter_name": session.server or session.waiter_name,
        "customer_id": customer_id,
        "customer_name": customer_name,
        "split_from_id": session.split_from_id,
    }


def _hold_row(hold: Hold, now: dt.datetime) -> dict:
    return {
        "label": hold.label,
        "erased": not hold.label and hold.customer_id is not None,
        "held_from": hold.held_from,
        "held_until": hold.held_until,
        "party_size": hold.party_size,
        "reserving": hold.held_from - RESERVED_LEAD <= now,
    }


def _reservation_row(hold: Hold) -> dict:
    return {
        "reservation_id": hold.source_ref,
        "label": hold.label,
        "erased": not hold.label and hold.customer_id is not None,
        "held_from": hold.held_from,
        "party_size": hold.party_size,
    }


def table_out(table: Table, scope: Scope) -> dict:
    """One table of ``scope``'s business as ``table.table.list`` paints it, read again now (also after a write)."""
    now = timezone.now()
    row = tables_now(now, scope).select_related("zone").get(pk=table.pk)
    return table_rows([row], now)[0]
