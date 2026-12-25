"""What the kitchen reads of a ticket: the views of a dish and of a ticket, what Sales says today of each line, and
the views of the saved tickets.
"""

import datetime as dt
from collections.abc import Iterable
from dataclasses import dataclass, field, fields
from decimal import Decimal
from uuid import UUID

from apps.kitchen.models.tickets import ItemStatus, Ticket, TicketItem
from apps.kitchen.queries.reads import IN_FLIGHT, STRUCK, TO_DO
from apps.sale.models.orders import Order, OrderLine
from base.queries.people import without_address


@dataclass
class LineFacts:
    """What Sales says today of the line of a dish: voided, and its check's status, title and source. A line charged
    before its check was merged into another stays on the merged check: it reads the check that stayed."""

    removed_at: dt.datetime | None
    void_reason: str
    order_id: UUID
    order_status: str
    order_closed_at: dt.datetime | None
    order_label: str
    order_source: str = ""

    @property
    def check_deleted(self) -> bool:
        return self.order_status == Order.Status.VOIDED


@dataclass
class ItemView:
    id: UUID
    position: int
    sale_line_id: UUID | None
    product_id: UUID | None
    category_id: UUID | None
    name: str
    quantity: Decimal
    unit: str
    notes: str
    station_id: UUID | None
    station_name: str
    destination: str
    printer_usage: str
    printer_name: str
    status: str
    void_reason: str
    ready_at: dt.datetime | None
    total: int
    facts: LineFacts | None = None
    modifiers: list[str] = field(default_factory=list)
    allergy: list[str] = field(default_factory=list)
    allergy_in_dish: list[str] = field(default_factory=list)
    menu_name: str = ""
    menu_dish: int = 0

    @property
    def menu_line_id(self) -> UUID | None:
        """The menu's line of the check this dish is a dish of: the dishes of one menu share it."""
        return self.sale_line_id if self.menu_dish else None

    @property
    def struck(self) -> bool:
        return self.status in STRUCK

    @property
    def to_do(self) -> bool:
        return self.status in TO_DO


#: What a saved dish keeps of its view, by the same names: all of it but what Sales says of its line today.
SAVED = tuple(column.name for column in fields(ItemView) if column.name != "facts")


@dataclass
class TicketView:
    id: UUID
    number: str
    day: dt.date
    sequence: int
    order_id: UUID | None
    round_no: int
    label: str
    order_type: str
    priority: str
    status: str
    notes: str
    waiter: str
    received_at: dt.datetime
    started_at: dt.datetime | None
    ready_at: dt.datetime | None
    served_at: dt.datetime | None
    cancelled_at: dt.datetime | None
    rush_count: int
    saved: bool
    items: list[ItemView] = field(default_factory=list)

    @property
    def short_number(self) -> str:
        return self.number[-4:]

    @property
    def online(self) -> bool:
        """Its check is an online order's (ONLINE_ORDER-F08), as Sales says of its dishes' lines."""
        return any(item.facts and item.facts.order_source == Order.Source.ONLINE for item in self.items)

    @property
    def live_items(self) -> list[ItemView]:
        return [item for item in self.items if not item.struck]

    @property
    def total(self) -> int:
        return sum(
            item.total for item in self.items if item.status != ItemStatus.VOIDED
        )


@dataclass(frozen=True)
class Change:
    """What Sales did that changes a ticket: ``item_voided``, ``cancelled``, ``ready`` or ``served``."""

    kind: str
    at: dt.datetime
    item_id: UUID | None = None
    notes: str = ""


def _item_view(item: TicketItem, facts: LineFacts | None) -> ItemView:
    return ItemView(**{name: getattr(item, name) for name in SAVED}, facts=facts)


#: What a dish reads of its check.
CHECK = ("id", "status", "closed_at", "label", "source", "merged_into_id")


def facts_on(check: dict, removed_at: dt.datetime | None, void_reason: str) -> LineFacts:
    return LineFacts(
        removed_at=removed_at,
        void_reason=void_reason,
        order_id=check["id"],
        order_status=check["status"],
        order_closed_at=check["closed_at"],
        order_label=check["label"],
        order_source=check["source"],
    )


def line_facts(line_ids: Iterable[UUID]) -> dict[UUID, LineFacts]:
    ids = [line_id for line_id in line_ids if line_id]
    if not ids:
        return {}
    rows = list(
        OrderLine.objects.filter(pk__in=ids).values("id", "removed_at", "void_reason", *(f"order__{name}" for name in CHECK))
    )
    checks = [{name: row[f"order__{name}"] for name in CHECK} for row in rows]
    stayed = stayed_checks(check["id"] for check in checks if check["merged_into_id"])
    return {
        row["id"]: facts_on(stayed.get(check["id"], check), row["removed_at"], row["void_reason"])
        for row, check in zip(rows, checks, strict=True)
    }


def online_check(order_id: UUID | None) -> bool:
    """Whether the check ``order_id`` is an online order's (ONLINE_ORDER-F08)."""
    return order_id is not None and Order.objects.filter(pk=order_id, source=Order.Source.ONLINE).exists()


def current_checks(order_ids: Iterable[UUID | None]) -> dict[UUID, UUID]:
    """The check each of ``order_ids`` is today: itself or, once merged into another, the check that stayed."""
    current = {order_id: order_id for order_id in order_ids if order_id}
    merged = True
    while merged:
        merged = dict(
            Order.objects.filter(pk__in=set(current.values()))
            .exclude(merged_into_id=None)
            .values_list("id", "merged_into_id")
        )
        current = {order_id: merged.get(check, check) for order_id, check in current.items()}
    return current


def joined_checks(order_id: UUID) -> set[UUID]:
    """The check ``order_id`` and every check merged into it, also into one merged into it in turn: what was charged
    on a check before its merge stays on that check."""
    found, latest = {order_id}, {order_id}
    while latest:
        # A merged check always ends voided: reading only the voided ones goes through Sales' index of its statuses.
        merged = Order.objects.filter(status=Order.Status.VOIDED, merged_into_id__in=latest)
        latest = set(merged.values_list("id", flat=True)) - found
        found |= latest
    return found


def stayed_checks(order_ids: Iterable[UUID]) -> dict[UUID, dict]:
    """What the check that stayed says today, for each check of ``order_ids`` merged into another."""
    current = current_checks(order_ids)
    rows = {row["id"]: row for row in Order.objects.filter(pk__in=set(current.values())).values(*CHECK)}
    return {order_id: rows[check] for order_id, check in current.items()}


def check_today(order: Order) -> dict:
    """What ``order`` says today or, once merged into another, what the check that stayed says."""
    if order.merged_into_id is None:
        return {name: getattr(order, name) for name in CHECK}
    return stayed_checks([order.id])[order.id]


def check_title(ticket: Ticket, dishes: list[ItemView], own_check: UUID | None) -> str:
    """Where a ticket on the line goes now: the title of the check that sent it (``own_check``, the one that stayed if
    it was merged), moved to another table or seated again, as long as it holds one of its dishes; otherwise the title
    of the check its dishes went to. A dish voided in the till, or on a check deleted while the round goes on, does not
    count. With no title on them, as when its table was taken away, it says only the name given when it was sent. A
    ticket served or cancelled, made by hand or whose dishes went to checks with different titles, none of them its own,
    keeps its own."""
    if ticket.status not in IN_FLIGHT:
        return ticket.label
    standing = [dish.facts for dish in dishes if dish.facts and not dish.facts.removed_at]
    kept = [facts for facts in standing if not facts.check_deleted] or standing
    ours = [facts for facts in kept if facts.order_id == own_check] or kept
    titles = {facts.order_label for facts in ours} - {""}
    if len(titles) == 1:
        return titles.pop()
    return ticket.said_label if ours and not titles else ticket.label


def saved_views(tickets: Iterable[Ticket]) -> list[TicketView]:
    """The views of saved tickets (their items prefetched or not), with what Sales says of their lines."""
    tickets = list(tickets)
    items_of = {ticket.id: list(ticket.items.all()) for ticket in tickets}
    facts = line_facts(
        item.sale_line_id for items in items_of.values() for item in items
    )
    dishes_of = {
        ticket.id: [_item_view(item, facts.get(item.sale_line_id)) for item in items_of[ticket.id]]
        for ticket in tickets
    }
    checks = current_checks(ticket.order_id for ticket in tickets)
    return [
        TicketView(
            id=ticket.id,
            number=ticket.number,
            day=ticket.day,
            sequence=ticket.sequence,
            order_id=ticket.order_id,
            round_no=ticket.round_no,
            label=check_title(ticket, dishes_of[ticket.id], checks.get(ticket.order_id)),
            order_type=ticket.order_type,
            priority=ticket.priority,
            status=ticket.status,
            notes=ticket.notes,
            # A colleague's address only reaches whoever sees the team's contact details: a ticket saved with one reads
            # without it.
            waiter=without_address(ticket.waiter),
            received_at=ticket.received_at,
            started_at=ticket.started_at,
            ready_at=ticket.ready_at,
            served_at=ticket.served_at,
            cancelled_at=ticket.cancelled_at,
            rush_count=ticket.rush_count,
            saved=True,
            items=dishes_of[ticket.id],
        )
        for ticket in tickets
    ]
