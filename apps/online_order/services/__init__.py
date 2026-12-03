"""Write operations of Online orders: one operation = one transaction, with its event in the outbox.

The order a table's customer sends (``online_order.public.send``) runs through base's public door holding
``online_order.public`` alone, and asks the other apps with ``order_caller(ctx)``: the visitor's context able to read
the table and the menu with its prices (``ORDER_READS``). Every price is the server's. When the table has an open check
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

from apps.customer.services.writes import lock_customers
from apps.online_order import events
from apps.online_order.delivery_order import delivery_terms, not_acceptable
from apps.online_order.models import Order, OrderLine, Settings, TableCode
from apps.online_order.pickup import customer_card, pickup_check, pickup_moment
from apps.online_order.sale_check import into_sale_check
from apps.online_order.queries import COMBO_PAGE, ORDER_NOT_FOUND, PUBLIC, code_row, ordering_open, settings_row, table_of
from apps.online_order.queries.ordering_ahead import current_settings, refuse_while_delivery_off, refuse_while_pickup_off
from apps.online_order.schemas import (
    MergedIn,
    OrderDecidedOut,
    OrderRefIn,
    PublicSendIn,
    PublicSentOut,
    ReassignedOut,
    SendLineIn,
    SettingsIn,
    SettingsOut,
    TableCodeOut,
)
from apps.table.schemas.tables import TableRefIn
from base.apps_on import active_apps
from base.catalog_groups import every_row
from base.operations import call
from base.throttle import RateLimited, allow, client_key

from . import delivery_zones as delivery_zones

#: Bytes of randomness in a table's code: 128 bits, 22 characters in the URL.
CODE_BYTES = 16


@operation(
    "online_order.qr_code.regenerate",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.change_qr_code",
    input=TableRefIn,
    output=TableCodeOut,
    expose_api=True,
    ai={
        "description": "Gives a table, by its id or its number (with its zone if the number repeats), a new code for "
        "its ordering QR: the QR printed before stops working at once and the new one has to be printed. A table "
        "without a code gets its first one. It cannot be undone.",
        "risk": "high",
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
def regenerate_qr_code(ctx: OperationContext, data: TableRefIn) -> dict:
    """One upsert on the table's row: two regenerations at once of a table without a code never collide."""
    table = call(ctx, "table.table.get", data.model_dump(exclude_none=True))
    code = TableCode(table_id=table.id, code=secrets.token_urlsafe(CODE_BYTES), issued_at=timezone.now())
    TableCode.objects.bulk_create(
        [code], update_conflicts=True, unique_fields=["table_id"], update_fields=["code", "issued_at"]
    )
    record_event(ctx, events.QR_CODE_REGENERATED, {"table_id": str(table.id)})
    return code_row(ctx, table, code)


#: What the send adds to the visitor's in the other apps: its table and the menu with its prices, each a read.
ORDER_READS = frozenset({"table.view_table", "inventory.view_product", "modifier.view", "combo.view"})
#: Who sends when nobody is signed in, as the outbox names them.
ONLINE_ACTOR = "online order"
#: Orders one table, and the whole business, may send within ``LIMIT_WINDOW`` seconds. By table, not by phone: the
#: phones on the restaurant's Wi-Fi share one address.
TABLE_LIMIT = 10
BUSINESS_LIMIT = 120
LIMIT_WINDOW = 600
#: What putting an order straight into the table's open check adds to the visitor's: writing in that check of Sales.
CHECK_WRITES = frozenset({"sale.add_sale"})
#: What accepting it automatically adds when the table has no check: seating the table, which opens its check.
SEAT_WRITES = CHECK_WRITES | {"table.add_session"}
TOO_MANY_ORDERS = _("Too many orders in a row. Try again in a few minutes or ask the staff for help.")
DECIDED = _("This order has already been decided.")
CLOSED = _("Orders are not being taken right now. Ask the staff.")
NOT_ON_MENU = _("This is no longer on the menu: take it out of your order and send it again.")


def order_caller(ctx: OperationContext) -> OperationContext:
    """``ctx`` able to read the table and the menu with its prices in the other apps (and only that)."""
    actor = ctx.actor if ctx.actor is not None else ONLINE_ACTOR
    return replace(ctx, actor=actor, permissions=ctx.permissions | ORDER_READS)


def _count(ctx: OperationContext, sender: str) -> None:
    """One more order of this sender (a table, or a device ordering for pickup) and of the business; 429 past either
    limit."""
    slug = ctx.scope.key
    within = allow(f"online_order:send:{slug}:{sender}", limit=TABLE_LIMIT, window=LIMIT_WINDOW) and allow(
        f"online_order:send:{slug}", limit=BUSINESS_LIMIT, window=LIMIT_WINDOW
    )
    if not within:
        raise RateLimited(str(TOO_MANY_ORDERS))


def _not_on_menu(index: int) -> Conflict:
    message = str(NOT_ON_MENU)
    return Conflict(message, code="online_order.not_on_menu", fields={f"lines.{index}": message})


def _dish(caller: OperationContext, index: int, line: SendLineIn, dishes: dict) -> OrderLine:
    """A dish of the menu at its price, its options valued by Modifiers (which checks each group's rules)."""
    dish = dishes.get(line.product_id)
    if dish is None:
        raise _not_on_menu(index)
    picks = []
    if line.option_ids or "modifier" in active_apps(caller.scope):
        resolved = call(
            caller,
            "modifier.selection.resolve",
            {"product_id": str(dish.id), "option_ids": [str(option) for option in line.option_ids]},
            unavailable=_not_on_menu(index),
        )
        picks = [
            {"option_id": str(pick.option_id), "name": pick.name, "price_delta": pick.price_delta}
            for pick in resolved.picks
        ]
    unit_price = dish.price + sum(pick["price_delta"] for pick in picks)
    return OrderLine(product_id=dish.id, name=dish.name, unit_price=unit_price, picks=picks)


def _set_menu(caller: OperationContext, index: int, line: SendLineIn, set_menus: dict, channel: str) -> OrderLine:
    """A set menu on sale, priced by Menus and combos with its supplements (which checks each course's rules)."""
    combo = set_menus.get(line.combo_id)
    if combo is None:
        raise _not_on_menu(index)
    choices = [{"option_id": str(choice.option_id), "quantity": choice.quantity} for choice in line.choices]
    resolved = call(caller, "combo.combo.resolve", {"id": str(combo.id), "choices": choices, "channel": channel})
    picks = [
        {
            "option_id": str(dish.option_id),
            "name": dish.product_name,
            "course": dish.group_name,
            "quantity": dish.quantity,
            "price_delta": dish.price_delta,
        }
        for dish in resolved.components
    ]
    return OrderLine(combo_id=combo.id, name=combo.name, unit_price=resolved.amount, picks=picks)


def _priced(caller: OperationContext, lines: list[SendLineIn], channel: str) -> list[OrderLine]:
    """Each line as the menu prices it today; the first one the menu does not offer refuses the order."""
    dishes, set_menus = {}, {}
    if any(line.product_id for line in lines):
        shown = every_row(caller, "inventory.product.list_for_sale", show_on_website=True)
        dishes = {row.id: row for row in shown}
    if any(line.combo_id for line in lines) and "combo" in active_apps(caller.scope):
        set_menus = {row.id: row for row in every_row(caller, "combo.combo.for_sale", page_size=COMBO_PAGE)}
    priced = []
    for index, line in enumerate(lines):
        own = (
            _dish(caller, index, line, dishes)
            if line.product_id
            else _set_menu(caller, index, line, set_menus, channel)
        )
        own.position, own.quantity, own.notes = index, line.quantity, line.notes
        priced.append(own)
    return priced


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
    if not ordering_open(caller):
        raise Conflict(str(CLOSED), code="online_order.closed")
    _count(ctx, str(table.id))
    lines = _priced(caller, data.lines, Order.Channel.DINE_IN)
    order = _saved(caller, lines, table_id=table.id)
    open_checks = [check.order_id for check in table.checks if check.order_id]
    if open_checks:
        writer = replace(caller, permissions=caller.permissions | CHECK_WRITES)
        _accepted(writer, order, into_check(writer, order, lines, open_checks[0]), decided_by="")
    elif current_settings().auto_accept:
        writer = replace(caller, permissions=caller.permissions | SEAT_WRITES)
        _accepted(writer, order, into_check(writer, order, lines, seated_by=""), decided_by="")
    return {"id": order.id, "status": order.status, "total": order.total}


def _send_ahead(caller: OperationContext, data: PublicSendIn) -> dict:
    """An order ahead for pickup or delivery: today's time within the hours, the customer's card, and it waits for the
    staff. For delivery, also its zone's minimum and charge."""
    details = data.delivery or data.pickup
    if data.delivery:
        block, channel = "delivery", Order.Channel.DELIVERY
        refuse_while_delivery_off()
    else:
        block, channel = "pickup", Order.Channel.TAKEAWAY
        refuse_while_pickup_off()
    pickup_at = pickup_moment(caller, details.time, block)
    _count(caller, f"pickup:{client_key(caller.request) if caller.request else ''}")
    lines = _priced(caller, data.lines, channel)
    where = delivery_terms(caller, data.delivery, lines) if data.delivery else {}
    customer_id = customer_card(caller, details.name, details.phone, block)
    order = _saved(caller, lines, channel=channel, customer_id=customer_id, pickup_at=pickup_at, **where)
    return {"id": order.id, "status": order.status, "total": order.total}


def _saved(caller: OperationContext, lines: list[OrderLine], **fields) -> Order:
    """The order with ``lines`` and ``fields``, pending, and its event; its total adds a delivery charge."""
    dishes = sum(line.unit_price * line.quantity for line in lines)
    order = Order.objects.create(total=dishes + fields.get("delivery_fee", 0), **fields)
    for line in lines:
        line.order = order
    OrderLine.objects.bulk_create(lines)
    record_event(caller, events.ORDER_SENT, {"order_id": str(order.id), "table_id": _id(order.table_id), "total": order.total})
    return order


def _id(value) -> str | None:
    return None if value is None else str(value)


def into_check(ctx: OperationContext, order: Order, lines: list[OrderLine], check_id=None, *, seated_by=None):
    """Puts ``lines`` of ``order`` into the table's check (opening it in Tables, as an online order's, when none is
    given) at Sales' prices, and sends the check's round to the kitchen to eat in; the check's id. ``seated_by`` is who
    Tables names as the table's waiter when it opens it, ``ctx``'s actor if not said."""
    if check_id is None:
        seater = ctx if seated_by is None else replace(ctx, actor=seated_by)
        check_id = call(seater, "table.session.open", {"table_id": str(order.table_id), "source": "online"}).order_id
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


def _waiting(order_id) -> Order:
    """The order, locked after its table's code (as the send locks them); refused once somebody decided on it."""
    found = Order.objects.filter(pk=order_id).values("table_id").first()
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
        "phone or one ordered ahead for pickup (find it with online_order.order.list): a table's goes on the table, a "
        "pickup one opens its own takeaway check in the customer's name, and its dishes go to the kitchen.",
        "risk": "normal",
        "asks": {
            "en": ("let table 4's online order through", "the online order from the terrace can go through"),
            "es": ("da paso al pedido online de la mesa 4", "el pedido online de la terraza, adelante"),
        },
    },
)
def accept_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    order = _waiting(data.id)
    # With the person's own permissions: whoever accepts is who seats the table, or opens the takeaway check, and
    # writes in it.
    if order.channel == Order.Channel.DELIVERY:
        raise not_acceptable()
    if order.channel == Order.Channel.TAKEAWAY:
        check_id = pickup_check(ctx, order, list(order.lines.all()))
    else:
        table = call(ctx, "table.table.get", {"id": str(order.table_id)})
        open_checks = [check.order_id for check in table.checks if check.order_id]
        check_id = into_check(ctx, order, list(order.lines.all()), open_checks[0] if open_checks else None)
    _accepted(ctx, order, check_id, decided_by=_who(ctx))
    return {"id": order.id, "status": order.status}


@operation(
    "online_order.order.reject",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.change_order",
    input=OrderRefIn,
    output=OrderDecidedOut,
    expose_api=True,
    ai={
        "description": "Rejects an online order a table's customer sent from their phone that waits for the staff "
        "(find it with online_order.order.list): nothing of it goes on the table nor to the kitchen. It cannot be "
        "undone.",
        "risk": "normal",
        "asks": {
            "en": ("reject table 9's online order, nobody is sitting there", "refuse the online order from table 4"),
            "es": ("rechaza el pedido online de la mesa 9, que ahí no hay nadie", "no admitas el pedido online de la mesa 4"),
        },
    },
)
def reject_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    order = _waiting(data.id)
    record_event(ctx, events.ORDER_REJECTED, _decided(ctx, order, Order.Status.REJECTED, _who(ctx)))
    return {"id": order.id, "status": order.status}


#: The platform's own writes (reactions): the system has every permission; no role is given this one.
SYSTEM = "online_order.system"


@operation(
    "online_order.customer.reassign",
    kind="command",
    permission=SYSTEM,
    input=MergedIn,
    output=ReassignedOut,
    ai=INTERNAL,
)
def reassign_customer(ctx: OperationContext, data: MergedIn) -> dict:
    """The orders of a card merged into another move to the card that stays."""
    # The card that stays before the orders that move to it, as Customers locks it while merging; one already gone
    # takes nothing.
    if data.id == data.absorbed_id or not lock_customers([data.id]):
        return {"changed": 0}
    moved = Order.objects.filter(customer_id=data.absorbed_id).update(customer_id=data.id)
    if moved:
        record_event(ctx, events.CUSTOMER_REASSIGNED, {"id": str(data.id), "absorbed_id": str(data.absorbed_id)})
    return {"changed": moved}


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
