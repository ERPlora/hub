"""Write operations of Online orders: one operation = one transaction, with its event in the outbox.

The order a table's customer sends (``online_order.public.send``) runs through base's public door holding
``online_order.public`` alone, and asks the other apps with ``order_caller(ctx)``: the visitor's context able to read
the table and the menu with its prices (``ORDER_READS``). Every price is the server's, and the order's total is what the
till charges for its lines (``apps.online_order.order_prices``). When the table has an open check
the order goes straight into it, with no more than writing in that check (``CHECK_WRITES``); when the business accepts
orders automatically it also opens the check, with no more than seating the table (``SEAT_WRITES``); otherwise it
waits until somebody of the staff accepts it (the table's check opens with their own permissions) or rejects it.
Outside the opening hours, when the business takes orders only within them, nothing is saved. Without a table's code
the order is ordered ahead for pickup or delivery (``apps.online_order.pickup``): it is saved with the customer's card
and the time, and always waits; for delivery, also where it goes and its zone's charge
(``apps.online_order.delivery_order``).
"""

import secrets
from dataclasses import replace

from django.db import IntegrityError
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import INTERNAL, atomic, operation
from live.outbox import record_event

from apps.online_order import events
from apps.online_order.apps import ONLINE_ACTOR
from apps.online_order.delivery_order import delivery_terms
from apps.online_order.models import Order, OrderLine, Settings, TableCode
from apps.online_order.order_prices import charged, priced_lines
from apps.online_order.pickup import ahead_check, customer_card, pickup_moment
from apps.online_order.sale_check import into_sale_check
from apps.online_order.services.attempts import order_before, orders_ahead_turn
from apps.online_order.queries import ORDER_NOT_FOUND, PUBLIC, code_row, ordering_open, settings_row, table_of
from apps.online_order.queries.ordering_ahead import current_settings, refuse_while_delivery_off, refuse_while_pickup_off
from apps.online_order.queries.table_payment import open_checks
from apps.online_order.schemas import (
    OrderDecidedOut,
    OrderRefIn,
    PublicSendIn,
    PublicSentOut,
    SettingsIn,
    SettingsOut,
    TableCodeOut,
)
from apps.online_order.schemas.public_cancel import PublicCancelIn, PublicCancelledOut
from apps.online_order.schemas.said import QrTableRefIn
from base.as_shown import as_shown
from base.operations import call
from base.attempts import attempt_of
from base.throttle import RateLimited, allow, client_key

from . import attempts as attempts
from . import delivery_zones as delivery_zones
from . import qr_print as qr_print
from . import reactions as reactions
from . import table_payment as table_payment

#: Bytes of randomness in a table's code: 128 bits, 22 characters in the URL.
CODE_BYTES = 16


@operation(
    "online_order.qr_code.regenerate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.change_qr_code",
    input=QrTableRefIn,
    output=TableCodeOut,
    expose_api=True,
    ai={
        "description": "Gives a table, by its id or its number (with its zone if the number repeats), a new code for "
        "its ordering QR: the QR printed before stops working at once and the new one has to be printed. A table "
        "without a code gets its first one. It cannot be undone.",
        "risk": "high",
        "check": "online_order.qr_code.table",
        "asks": {
            "en": (
                "regenerate the QR code of table 4 on the terrace",
                "someone took a photo of table 7's QR code, give it a new one",
            ),
            "es": (
                "regenera el código QR de la mesa 4 de la terraza",
                "alguien se ha llevado una foto del código QR de la mesa 7, genera otro",
            ),
        },
    },
)
def regenerate_qr_code(ctx: OperationContext, data: QrTableRefIn) -> dict:
    """Gives a table a new QR, its first one or one that replaces the QR it has. The QR printed before stops
    working, so the new card has to be printed and put on the table. It cannot be undone."""
    table = call(ctx, "table.table.get", data.model_dump(exclude_none=True))
    # One upsert on the table's row: two regenerations at once of a table without a code never collide.
    code = TableCode(table_id=table.id, code=secrets.token_urlsafe(CODE_BYTES), issued_at=timezone.now())
    TableCode.objects.bulk_create(
        [code], update_conflicts=True, unique_fields=["table_id"], update_fields=["code", "issued_at"]
    )
    record_event(ctx, events.QR_CODE_REGENERATED, {"table_id": str(table.id)})
    return code_row(ctx, table, code)


#: What the send adds to the visitor's in the other apps: its table and the menu with its prices, each a read.
ORDER_READS = frozenset({"table.view_table", "inventory.view_product", "modifier.view", "combo.view"})
#: Orders one table, and the whole business, may send (and as many cancel) within ``LIMIT_WINDOW`` seconds. By table,
#: not by phone: the phones on the restaurant's Wi-Fi share one address.
TABLE_LIMIT = 10
BUSINESS_LIMIT = 120
LIMIT_WINDOW = 600
#: What putting an order straight into the table's open check adds to the visitor's: writing in that check of Sales.
CHECK_WRITES = frozenset({"sale.add_sale"})
#: What accepting it automatically adds when the table has no check: seating the table, which opens its check and, at a
#: reserved table, puts the reservation's customer on it, as a person accepting it does with their own permissions.
SEAT_WRITES = CHECK_WRITES | {"table.add_session", "customer.manage"}
TOO_MANY_ORDERS = _("Too many orders in a row. Try again in a few minutes or ask the staff for help.")
DECIDED = _("This order has already been decided.")
CLOSED = _("Orders are not being taken right now. Ask the staff.")
PRICE_CHANGED = _("A price changed while you were ordering: your order shows it now. Check it and send it again.")


def order_caller(ctx: OperationContext) -> OperationContext:
    """``ctx`` able to read the table and the menu with its prices in the other apps (and only that)."""
    actor = ctx.actor if ctx.actor is not None else ONLINE_ACTOR
    return replace(ctx, actor=actor, permissions=ctx.permissions | ORDER_READS)


def _count(ctx: OperationContext, sender: str, action: str = "send") -> None:
    """One more order sent (or cancelled) by this sender (a table, or a device ordering for pickup) and in the
    business; 429 past either limit."""
    slug = ctx.scope.key
    within = allow(f"online_order:{action}:{slug}:{sender}", limit=TABLE_LIMIT, window=LIMIT_WINDOW) and allow(
        f"online_order:{action}:{slug}", limit=BUSINESS_LIMIT, window=LIMIT_WINDOW
    )
    if not within:
        raise RateLimited(str(TOO_MANY_ORDERS))




@operation(
    "online_order.public.send",
    kind="command",
    permission=PUBLIC,
    input=PublicSendIn,
    output=PublicSentOut,
    ai=INTERNAL,
)
def public_send(ctx: OperationContext, data: PublicSendIn) -> dict:
    caller = order_caller(ctx)
    if data.code is None:
        return _send_ahead(caller, data)
    # The code's row stays locked until the COMMIT: a regeneration of the table's code waits for this order, and one
    # that came first leaves the old code opening nothing.
    table = table_of(caller, data.code, codes=TableCode.objects.select_for_update())
    if (already := order_before(data)) is not None:
        return _answer(already)
    if not ordering_open(caller):
        raise Conflict(str(CLOSED), code="online_order.closed")
    _count(ctx, str(table.id))
    lines, amounts = priced_lines(caller, data.lines, Order.Channel.DINE_IN)
    total = charged(caller, lines, amounts).total
    as_shown(data.shown_total, total, app="online_order", message=PRICE_CHANGED)
    order = _saved(caller, lines, total, table_id=table.id, **attempt_of(data))
    checks = open_checks(table)
    if checks or current_settings().auto_accept:
        # Nobody of the staff seats the table, writes in its check nor sends its round: Tables and the kitchen name no
        # waiter, never this page's own label.
        writes = CHECK_WRITES if checks else SEAT_WRITES
        writer = replace(caller, actor="", permissions=caller.permissions | writes)
        check_id = into_check(writer, order, lines, table)
        _accepted(caller, order, check_id, decided_by="")
    return _answer(order)


def _answer(order: Order) -> dict:
    return {"id": order.id, "status": order.status, "total": order.total}


def _send_ahead(caller: OperationContext, data: PublicSendIn) -> dict:
    """An order ahead for pickup or delivery: today's time within the hours, the customer's card, and it waits for the
    staff. For delivery, also its zone's minimum and charge."""
    orders_ahead_turn()
    if (already := order_before(data)) is not None:
        return _answer(already)
    details = data.delivery or data.pickup
    if data.delivery:
        block, channel = "delivery", Order.Channel.DELIVERY
        refuse_while_delivery_off()
    else:
        block, channel = "pickup", Order.Channel.TAKEAWAY
        refuse_while_pickup_off()
    pickup_at = pickup_moment(caller, details.time, block)
    _count(caller, f"pickup:{client_key(caller.request) if caller.request else ''}")
    lines, amounts = priced_lines(caller, data.lines, channel)
    dishes = charged(caller, lines, amounts).total
    where = delivery_terms(caller, data.delivery, dishes) if data.delivery else {}
    total = charged(caller, lines, amounts, where["delivery_fee"]).total if where.get("delivery_fee") else dishes
    as_shown(data.shown_total, total, app="online_order", message=PRICE_CHANGED)
    customer_id = customer_card(caller, details.name, details.phone, block)
    order = _saved(
        caller, lines, total, channel=channel, customer_id=customer_id, pickup_at=pickup_at, **where, **attempt_of(data)
    )
    return _answer(order)


def _saved(caller: OperationContext, lines: list[OrderLine], total: int, **fields) -> Order:
    """The order with ``lines``, which come to ``total`` as the till charges them, and ``fields``, pending, and its
    event."""
    order = Order.objects.create(total=total, **fields)
    for line in lines:
        line.order = order
    OrderLine.objects.bulk_create(lines)
    record_event(caller, events.ORDER_SENT, {"order_id": str(order.id), "table_id": _id(order.table_id), "total": order.total})
    return order


def _id(value) -> str | None:
    return None if value is None else str(value)


def _party(table) -> dict:
    """Whose party sits when the order opens the check of ``table``: whoever orders from its QR already sits there, so
    at a table its reservations paint Reserved it is the reservation whose time is nearest now."""
    if not table.reservations:
        return {}
    now = timezone.now()
    nearest = min(table.reservations, key=lambda shown: abs(shown.held_from - now))
    return {"reservation_id": str(nearest.reservation_id)}


def into_check(ctx: OperationContext, order: Order, lines: list[OrderLine], table):
    """Puts ``lines`` of ``order`` into the check of ``table`` (opening it in Tables, as an online order's, when it has
    none) at Sales' prices, and sends the check's round to the kitchen to eat in; the check's id. ``ctx``'s actor is
    who Tables names as the table's waiter when it opens it and who the kitchen names as the round's."""
    checks = open_checks(table)
    if checks:
        check_id = checks[0]
    else:
        seat = {"table_id": str(order.table_id), "source": "online", **_party(table)}
        check_id = call(ctx, "table.session.open", seat).order_id
    into_sale_check(ctx, check_id, lines, Order.Channel.DINE_IN)
    return check_id


def _who(ctx: OperationContext) -> str:
    """Who decides, by their id: a person's own, or the platform's label."""
    pk = getattr(ctx.actor, "pk", None)
    return str(pk if pk is not None else (ctx.actor or ""))[:64]


def _decided(ctx: OperationContext, order: Order, status: str, decided_by: str) -> dict:
    order.status, order.decided_by, order.decided_at = status, decided_by, timezone.now()
    order.save(update_fields=["status", "decided_by", "decided_at"])
    return {"order_id": str(order.id), "table_id": _id(order.table_id), "total": order.total}


def _accepted(ctx: OperationContext, order: Order, check_id, *, decided_by: str) -> None:
    payload = _decided(ctx, order, Order.Status.ACCEPTED, decided_by)
    record_event(ctx, events.ORDER_ACCEPTED, {**payload, "sale_order_id": str(check_id)})


def _waiting(order_id, table_id=None) -> Order:
    """The order (of ``table_id``, when given), locked after its table's code (as the send locks them); refused once
    somebody decided on it."""
    orders = Order.objects.filter(pk=order_id)
    if table_id is not None:
        orders = orders.filter(table_id=table_id)
    found = orders.values("table_id").first()
    if found is None:
        raise NotFound(str(ORDER_NOT_FOUND), code="online_order.order_not_found")
    list(TableCode.objects.select_for_update().filter(table_id=found["table_id"]))
    order = Order.objects.select_for_update().get(pk=order_id)
    if order.status != Order.Status.PENDING:
        raise Conflict(str(DECIDED), code="online_order.order_decided")
    return order


@operation(
    "online_order.order.accept",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.change_order",
    input=OrderRefIn,
    output=OrderDecidedOut,
    expose_api=True,
    ai={
        "description": "Lets through an online order that waits for the staff, one a table's customer sent from their "
        "phone or one ordered ahead for pickup or delivery (find it with online_order.order.list): a table's goes on "
        "the table, one ordered ahead opens its own check in the customer's name, with the delivery charge if it is "
        "delivered, and its dishes go to the kitchen.",
        "risk": "normal",
        "asks": {
            "en": ("let table 4's online order through", "the online order from the terrace can go through"),
            "es": ("da paso al pedido online de la mesa 4", "el pedido online de la terraza, adelante"),
        },
    },
)
def accept_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    """Accepts an online order that waits for the staff and sends its dishes to the kitchen. One a table's customer
    sent from their phone goes on the table's check; one ordered ahead for pickup or delivery opens a check of its
    own in the customer's name, with the delivery charge if it is delivered."""
    order = _waiting(data.id)
    # With the person's own permissions: whoever accepts is who seats the table, or opens the order ahead's check, and
    # writes in it.
    if order.channel != Order.Channel.DINE_IN:
        check_id = ahead_check(ctx, order, list(order.lines.all()))
    else:
        table = call(ctx, "table.table.get", {"id": str(order.table_id)})
        check_id = into_check(ctx, order, list(order.lines.all()), table)
    _accepted(ctx, order, check_id, decided_by=_who(ctx))
    return {"id": order.id, "status": order.status, "sale_order_id": check_id}


@operation(
    "online_order.order.reject",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.change_order",
    input=OrderRefIn,
    output=OrderDecidedOut,
    expose_api=True,
    ai={
        "description": "Rejects an online order that waits for the staff, one a table's customer sent from their phone "
        "or one ordered ahead for pickup or delivery (find it with online_order.order.list): nothing of it goes into a "
        "check nor to the kitchen. It cannot be undone.",
        "risk": "normal",
        "asks": {
            "en": ("reject table 9's online order, nobody is sitting there", "refuse the online order from table 4"),
            "es": ("rechaza el pedido online de la mesa 9, que ahí no hay nadie", "no admitas el pedido online de la mesa 4"),
        },
    },
)
def reject_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    """Rejects an online order that waits for the staff: nothing of it goes into a check nor to the kitchen. It is
    for one a table's customer sent from their phone or one ordered ahead for pickup or delivery. It cannot be
    undone."""
    order = _waiting(data.id)
    record_event(ctx, events.ORDER_REJECTED, _decided(ctx, order, Order.Status.REJECTED, _who(ctx)))
    return {"id": order.id, "status": order.status}


@operation(
    "online_order.public.cancel",
    kind="command",
    permission=PUBLIC,
    input=PublicCancelIn,
    output=PublicCancelledOut,
    ai=INTERNAL,
)
def public_cancel(ctx: OperationContext, data: PublicCancelIn) -> dict:
    """A table's order its phone sent, while nobody of the staff has decided it: whoever comes second is told it is
    decided."""
    caller = order_caller(ctx)
    table = table_of(caller, data.code, codes=TableCode.objects.select_for_update())
    _count(ctx, str(table.id), action="cancel")
    order = _waiting(data.id, table_id=table.id)
    record_event(caller, events.ORDER_CANCELLED, _decided(caller, order, Order.Status.CANCELLED, decided_by=""))
    return {"id": order.id, "status": order.status}


def _settings_row_locked() -> Settings:
    """The settings' one row, locked; created with the factory values the first time. Two first saves at once: the
    second one's row loses to the unique single row, and it takes the first one's, locked."""
    settings = Settings.objects.select_for_update().first()
    if settings is not None:
        return settings
    try:
        with atomic():
            return Settings.objects.create()
    except IntegrityError:
        return Settings.objects.select_for_update().get()


@operation(
    "online_order.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.manage_settings",
    input=SettingsIn,
    output=SettingsOut,
    expose_api=True,
    ai={
        "description": "Changes whether what diners choose on the table's QR goes straight onto the table, whether "
        "they may only choose within the opening hours, whether customers may order ahead for pickup from the "
        "pickup address, and whether they may order delivery to the delivery zones. Only the settings given change.",
        "risk": "normal",
        "asks": {
            "en": (
                "let what diners choose on the table's QR go straight onto the table",
                "diners can use the table's QR only within opening hours",
                "let customers order ahead for pickup",
                "let customers order delivery",
            ),
            "es": (
                "que lo que elijan los clientes con el QR de la mesa entre directo en la mesa",
                "que los clientes solo puedan usar el QR de la mesa dentro del horario",
                "que los clientes puedan encargar para recoger",
                "que los clientes puedan encargar a domicilio",
            ),
        },
    },
)
def update_settings(ctx: OperationContext, data: SettingsIn) -> dict:
    """Changes the settings of Online orders, such as turning pickup or delivery on, or letting a table's order go
    straight to the kitchen. Only what is sent changes."""
    wanted, current = data.model_dump(exclude_none=True), current_settings()
    changed = sorted(field for field, value in wanted.items() if getattr(current, field) != value)
    if not changed:
        return settings_row(ctx, current)
    settings = _settings_row_locked()
    for field in changed:
        setattr(settings, field, wanted[field])
    settings.updated_by = _who(ctx)
    settings.save()
    record_event(ctx, events.SETTINGS_UPDATED, {"fields": changed})
    return settings_row(ctx, settings)
