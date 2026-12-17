"""Read operations of Online orders (``READ ONLY``): the tables with the code each one's QR carries, and the row of a
table and its code that a regeneration answers with too; and the table's page, which its QR opens without a session.

The tables are Tables' own, read by its operations' names (``base.operations.call``) with the permission of whoever
asks: whoever may not see the tables does not see their codes either.

The orders waiting for the staff are this app's own; their tables are read from Tables as the codes' are.

The page's reads (``online_order.public``, the one permission base's public door holds) name the table by its code and
read the other apps with ``menu_reader(ctx)``: the same context able to read the table and the menu, and nothing that
changes anything. A code that is no table's (regenerated, of a deleted table) is refused alike, saying nothing of the
business. The orders a phone sent are read by their ids, and only those of the code's table. Without a code, the same
reads are those of the page to order ahead, for pickup or delivery (``ordering_ahead``): the menu with no table, and
only the orders ahead, without where a delivery goes. While the business offers neither, that page reads only the
business's name.

Whether the business is open is Schedules' own answer, read with ``schedule.view`` added: nobody of the staff, nor the
visitor, needs a right in Schedules to know whether a table may order.
"""

from dataclasses import replace
from functools import partial
from typing import Any

from django.db.models import QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.online_order.measures import measure_of, units
from apps.online_order.models import Order, Settings, TableCode
from apps.online_order.schemas import (
    NoIn,
    OrderListIn,
    OrderOut,
    OrderRefIn,
    PublicCodeIn,
    PublicMenuOut,
    PublicOptionsIn,
    PublicOptionsOut,
    PublicOrdersIn,
    PublicOrdersOut,
    SettingsIn,
    SettingsOut,
    TableCodeListIn,
    TableCodePage,
    WaitingCountIn,
    WaitingCountOut,
    WaitingOrderPage,
)
from base.apps_on import active_apps
from base.catalog_groups import every_row, product_groups
from base.operations import business_name, call
from base.qr import public_url
from . import delivery_zones as delivery_zones
from . import qr_cards as qr_cards
from . import said as said
from . import table_check as table_check
from . import table_payment as table_payment
from . import waiting_tables as waiting_tables
from .ordering_ahead import ahead_offer, ahead_time, current_settings, delivered_to, refuse_while_both_off

PUBLIC = "online_order.public"
#: What the page's reads add to the visitor's: its table and the menu, each a read.
MENU_READS = frozenset(
    {"table.view_table", "inventory.view_product", "inventory.view_category", "modifier.view", "combo.view"}
)
QR_NOT_ACTIVE = _("This QR is no longer active; ask the staff for help.")
QR_NOT_ACTIVE_CODE = "online_order.qr_not_active"
NOT_ON_MENU = _("This dish is not on the menu.")
ORDER_NOT_FOUND = _("This order does not exist.")
DELETED_TABLE = _("Deleted table")
DELETED_CUSTOMER = _("Deleted customer")
#: The most menus a page of ``combo.combo.for_sale`` gives.
COMBO_PAGE = 50
#: What reading the business's hours adds: Schedules' read.
HOURS_READS = frozenset({"schedule.view"})
#: What naming who ordered for pickup adds: reading their card in Customers.
CUSTOMER_READS = frozenset({"customer.view"})


def pickup_url(ctx: OperationContext) -> str:
    """The address to order ahead for pickup: ``/p/<slug>/order`` on the hub's public address."""
    slug = ctx.scope.key
    return f"{public_url(slug, ctx.request)}p/{slug}/order"


def page_url(ctx: OperationContext, code: str) -> str:
    """The address of the table's page that ``code`` opens: ``/p/<slug>/order/<code>``."""
    return f"{pickup_url(ctx)}/{code}"


def code_row(ctx: OperationContext, table, code: TableCode | None) -> dict:
    """A table as Tables answers it, with its code (or none yet)."""
    return {
        "table_id": table.id,
        "table": table.label,
        "number": table.number,
        "zone_name": table.zone_name,
        "code": code.code if code else None,
        "url": page_url(ctx, code.code) if code else None,
        "issued_at": code.issued_at if code else None,
    }


@operation(
    "online_order.qr_code.list",
    kind="query",
    permission="online_order.view_qr_code",
    input=TableCodeListIn,
    output=TableCodePage,
    expose_api=True,
    ai={
        "description": "Lists the tables in the floor plan's order (2 before 10), each with its zone and, once its "
        "QR has been generated, the code its QR carries, the address of the table's ordering page and when the code "
        "was generated; a table without a code has none yet. A page at a time.",
        "asks": {
            "en": (
                "which tables already have their ordering QR code?",
                "give me the address of the QR code of each table",
            ),
            "es": (
                "¿qué mesas tienen ya su código QR para pedir?",
                "dame la dirección del código QR de cada mesa",
            ),
        },
    },
)
def list_qr_codes(ctx: OperationContext, params: TableCodeListIn) -> dict:
    tables = call(ctx, "table.table.list", {"limit": params.limit, "offset": params.offset})
    codes = TableCode.objects.in_bulk([table.id for table in tables.rows], field_name="table_id")
    return {
        "rows": [code_row(ctx, table, codes.get(table.id)) for table in tables.rows],
        "total": tables.total,
        "limit": params.limit,
        "offset": params.offset,
    }


def menu_reader(ctx: OperationContext) -> OperationContext:
    """``ctx`` able to read the table and the menu in the other apps (and only that)."""
    return replace(ctx, permissions=ctx.permissions | MENU_READS)


def table_of(reader: OperationContext, code: str, *, codes: QuerySet[TableCode] | None = None):
    """The table whose QR carries ``code``, as Tables answers it; a code that opens no table's page is not found.
    ``codes`` is where the code is looked for: a write passes its rows locked."""
    found = (TableCode.objects.all() if codes is None else codes).filter(code=code).first()
    if found is None:
        raise NotFound(str(QR_NOT_ACTIVE), code=QR_NOT_ACTIVE_CODE)
    try:
        return call(reader, "table.table.get", {"id": found.table_id})
    except NotFound as gone:
        # A deleted table's code opens nothing, as an unknown code.
        raise NotFound(str(QR_NOT_ACTIVE), code=QR_NOT_ACTIVE_CODE) from gone


def _hours_reader(ctx: OperationContext) -> OperationContext:
    return replace(ctx, permissions=ctx.permissions | HOURS_READS)


def ordering_open(ctx: OperationContext) -> bool:
    """Whether a table may send an order now: always, unless the business takes orders only within its hours."""
    if not current_settings().only_when_open:
        return True
    return call(_hours_reader(ctx), "schedule.business.is_open", {}).is_open


def settings_row(ctx: OperationContext, settings: Settings) -> dict:
    return {
        **{switch: getattr(settings, switch) for switch in SettingsIn.model_fields},
        "pickup_url": pickup_url(ctx),
        "hours_confirmed": call(_hours_reader(ctx), "schedule.week.get", {}).confirmed,
    }


@operation(
    "online_order.settings.get",
    kind="query",
    permission="online_order.manage_settings",
    input=NoIn,
    output=SettingsOut,
    expose_api=True,
    ai={
        "description": "Reads whether what diners choose on the table's QR goes straight onto the table, whether they "
        "may only choose within the opening hours, whether customers may order ahead for pickup, with the pickup "
        "address, or for delivery, and whether those hours are the business's own.",
        "asks": {
            "en": (
                "does what diners choose on the table's QR go straight onto the table?",
                "can diners use the table's QR outside opening hours?",
                "what is the address customers use to order ahead for pickup?",
            ),
            "es": (
                "¿lo que eligen los clientes con el QR de la mesa entra directo en la mesa?",
                "¿los clientes pueden usar el QR de la mesa fuera del horario?",
                "¿cuál es la dirección para que los clientes encarguen para recoger?",
            ),
        },
    },
)
def get_settings(ctx: OperationContext, data: NoIn) -> dict:
    return settings_row(ctx, current_settings())


def _dish(row: Any, known: dict) -> dict:
    """A row of ``inventory.product.list_for_sale``, as the customer sees it: with what its price is for and how its
    quantity is typed, by Inventory's units ``known``."""
    fields = ("id", "name", "description", "price", "image_url", "allergens", "price_quantity", "pricing_unit")
    return {**{field: getattr(row, field) for field in fields}, **measure_of(row, known).row()}


def _combos(reader: OperationContext) -> list[dict]:
    """The menus on sale with their courses, each dish with its allergens; none while Menus and combos is off."""
    if "combo" not in active_apps(reader.scope):
        return []
    return [
        {
            "id": combo.id,
            "name": combo.name,
            "price": combo.price,
            "image_url": combo.image_url,
            "courses": [
                {
                    "id": course.id,
                    "name": course.name,
                    "min_choices": course.min_choices,
                    "max_choices": course.max_choices,
                    "allow_repeat": course.allow_repeat,
                    "choices": [
                        {
                            "id": choice.id,
                            "product_id": choice.product_id,
                            "name": choice.product_name,
                            "price_delta": choice.price_delta,
                            "allergens": choice.allergens,
                        }
                        for choice in course.options
                    ],
                }
                for course in combo.groups
            ],
        }
        for combo in every_row(reader, "combo.combo.for_sale", page_size=COMBO_PAGE)
    ]


@operation(
    "online_order.public.menu",
    kind="query",
    permission=PUBLIC,
    input=PublicCodeIn,
    output=PublicMenuOut,
    ai=INTERNAL,
)
def public_menu(ctx: OperationContext, data: PublicCodeIn) -> dict:
    offer = ahead_offer() if not data.code else {"pickup_off": False, "delivery_off": False, "delivery_zones": []}
    if offer["pickup_off"] and offer["delivery_off"]:
        return _closed_ahead(ctx, offer)
    reader = menu_reader(ctx)
    table = table_of(reader, data.code) if data.code else None
    shown = every_row(reader, "inventory.product.list_for_sale", show_on_website=True)
    return {
        "business_name": business_name(ctx.scope),
        "table_number": table.number if table else None,
        "zone_name": table.zone_name if table else None,
        # Ordered ahead, its time is what has to be within the hours.
        "ordering_open": ordering_open(ctx) if table else True,
        **offer,
        "groups": [
            {"name": name, "items": items}
            for _id, name, items in product_groups(reader, shown, partial(_dish, known=units(reader)))
        ],
        "combos": _combos(reader),
    }


def _closed_ahead(ctx: OperationContext, offer: dict) -> dict:
    """The page to order ahead while the business offers neither pickup nor delivery: its name and nothing else."""
    empty = {"table_number": None, "zone_name": None, "ordering_open": False, "groups": [], "combos": []}
    return {"business_name": business_name(ctx.scope), **offer, **empty}


@operation(
    "online_order.public.options",
    kind="query",
    permission=PUBLIC,
    input=PublicOptionsIn,
    output=PublicOptionsOut,
    ai=INTERNAL,
)
def public_options(ctx: OperationContext, data: PublicOptionsIn) -> dict:
    reader = menu_reader(ctx)
    if data.code:
        table_of(reader, data.code)
    else:
        refuse_while_both_off()
    shown = every_row(reader, "inventory.product.list_for_sale", show_on_website=True)
    if not any(row.id == data.product_id for row in shown) and not _in_a_set_menu(reader, data.product_id):
        raise NotFound(str(NOT_ON_MENU), code="online_order.not_on_menu")
    groups = []
    if "modifier" in active_apps(reader.scope):
        groups = call(reader, "modifier.group.for_target", {"product_id": data.product_id}).groups
    return {
        "product_id": data.product_id,
        "groups": [
            {
                "id": group.id,
                "name": group.name,
                "min_choices": group.min_choices,
                "max_choices": group.max_choices,
                "allow_repeat": group.allow_repeat,
                "options": [
                    {"id": option.id, "name": option.name, "price_delta": option.price_delta, "allergens": option.allergens}
                    for option in group.options
                ],
            }
            for group in groups
        ],
    }


def _in_a_set_menu(reader: OperationContext, product_id) -> bool:
    """Whether ``product_id`` is a dish of a set menu on sale: its options are read even if not shown on its own."""
    menus = _combos(reader)
    return any(dish["product_id"] == product_id for menu in menus for course in menu["courses"] for dish in course["choices"])


def _menu_dish(pick: dict) -> str:
    """A dish of a set menu as the order names it: «2× Lentils», with its options in brackets («Hake (Rare)»)."""
    label = f"{pick['quantity']}× {pick['name']}" if pick["quantity"] > 1 else pick["name"]
    options = [option["name"] for option in pick.get("options", [])]
    return f"{label} ({', '.join(options)})" if options else label


def _waiting_line(line) -> dict:
    if line.combo_id:
        picks = [_menu_dish(pick) for pick in line.picks]
    else:
        picks = [pick["name"] for pick in line.picks]
    return {"name": line.name, "quantity": line.quantity, "unit": line.unit, "picks": picks, "notes": line.notes}


@operation(
    "online_order.public.orders",
    kind="query",
    permission=PUBLIC,
    input=PublicOrdersIn,
    output=PublicOrdersOut,
    ai=INTERNAL,
)
def public_orders(ctx: OperationContext, data: PublicOrdersIn) -> dict:
    if data.code:
        own = Order.objects.filter(table_id=table_of(menu_reader(ctx), data.code).id)
    else:
        own = Order.objects.exclude(channel=Order.Channel.DINE_IN)
    sent = own.filter(pk__in=data.ids).prefetch_related("lines")
    return {
        "orders": [
            {
                "id": order.id,
                "status": order.status,
                "channel": order.channel,
                "time": ahead_time(order),
                "lines": [_waiting_line(line) for line in order.lines.all()],
                "total": order.total,
                "created_at": order.created_at,
            }
            for order in sent.order_by("-created_at", "-id")
        ]
    }


def _tables(ctx: OperationContext, table_ids: set) -> dict:
    """The tables of ``table_ids`` as Tables answers them, by id; a deleted one is left out."""
    found = {}
    for table_id in table_ids:
        try:
            found[table_id] = call(ctx, "table.table.get", {"id": table_id})
        except NotFound:
            continue
    return found


def customer_cards(ctx: OperationContext, customer_ids: set) -> dict:
    """The cards of ``customer_ids`` as Customers answers them, by id; a deleted one is left out."""
    reader = replace(ctx, permissions=ctx.permissions | CUSTOMER_READS)
    found = {}
    for customer_id in customer_ids - {None}:
        try:
            found[customer_id] = call(reader, "customer.customer.detail", {"id": customer_id})
        except NotFound:
            continue
    return found


def _waiting_row(order: Order, table, card=None) -> dict:
    return {
        "id": order.id,
        "channel": order.channel,
        "table_id": order.table_id,
        "table": table.label if table else None,
        "number": table.number if table else None,
        "zone_name": table.zone_name if table else None,
        "customer_name": card.name if card else None,
        "customer_phone": (card.phone or None) if card else None,
        "pickup_at": order.pickup_at,
        **delivered_to(order),
        "lines": [_waiting_line(line) for line in order.lines.all()],
        "total": order.total,
        "created_at": order.created_at,
    }


def waiting_orders():
    """The orders the staff has yet to accept or reject, oldest first."""
    return Order.objects.filter(status=Order.Status.PENDING).order_by("created_at", "id")


@operation(
    "online_order.order.list",
    kind="query",
    permission="online_order.view_order",
    input=OrderListIn,
    output=WaitingOrderPage,
    expose_api=True,
    ai={
        # Neither «order» nor «pedido» in its words: a question of Staff's or Sales' about their own («he pedido»,
        # «cuentas») brought it before theirs.
        "description": "Lists what the tables' customers sent from their phones that still waits for the staff, oldest "
        "first: the table, the dishes and the total of each. A page at a time.",
        "asks": {
            "en": (
                "what have the tables sent from their phones that is still waiting?",
                "what did table 4 send from the phone?",
            ),
            "es": (
                "¿qué han mandado las mesas desde el móvil que sigue esperando?",
                "¿qué ha mandado la mesa 4 desde el móvil?",
            ),
        },
    },
)
def list_orders(ctx: OperationContext, params: OrderListIn) -> dict:
    waiting = waiting_orders()
    page = list(waiting.prefetch_related("lines")[params.offset : params.offset + params.limit])
    tables = _tables(ctx, {order.table_id for order in page} - {None})
    cards = customer_cards(ctx, {order.customer_id for order in page})
    return {
        "rows": [_waiting_row(order, tables.get(order.table_id), cards.get(order.customer_id)) for order in page],
        "total": waiting.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "online_order.order.count_pending",
    kind="query",
    permission="online_order.view_order",
    input=WaitingCountIn,
    output=WaitingCountOut,
    expose_api=True,
    # The bell's counter: only the orders ahead, since a table's order is decided from its table in the POS.
    ai=INTERNAL,
)
def count_pending(ctx: OperationContext, data: WaitingCountIn) -> dict:
    return {"count": waiting_orders().exclude(channel=Order.Channel.DINE_IN).count()}


@operation(
    "online_order.order.get",
    kind="query",
    permission="online_order.view_order",
    input=OrderRefIn,
    output=OrderOut,
    # What names an order on the assistant's card; the list is what answers a person.
    ai=INTERNAL,
)
def get_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    order = Order.objects.prefetch_related("lines").filter(pk=data.id).first()
    if order is None:
        raise NotFound(str(ORDER_NOT_FOUND), code="online_order.order_not_found")
    table = _tables(ctx, {order.table_id} - {None}).get(order.table_id)
    card = customer_cards(ctx, {order.customer_id}).get(order.customer_id)
    return {**_waiting_row(order, table, card), "label": _label(order, table, card), "status": order.status}


def _label(order: Order, table, card) -> str:
    """The order as the staff names it: its table, or who ordered it ahead."""
    if order.channel != Order.Channel.DINE_IN:
        return card.name if card else str(DELETED_CUSTOMER)
    return table.label if table else str(DELETED_TABLE)
