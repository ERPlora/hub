"""Writes of the orders (SALES_ORDER-F05, F10, F11): an order saved pending delivery, a pending one changed or
cancelled. Every check runs before anything is written; each line takes the customer's price of today. An order saved
again by the same attempt, whose first answer was lost on its way, gets the order the first one saved."""

import datetime as dt
from collections.abc import Callable
from uuid import UUID

from django.db import IntegrityError
from django.db.models import F
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, NotFound
from live.operations import atomic, operation
from live.outbox import record_event

from apps.sales_order import events
from apps.sales_order.models import OrderCounter, SalesOrder, SalesOrderLine
from apps.sales_order.prices import Priced, Pricer, Unpriced, weighed
from apps.sales_order.queries.orders import as_line, find_order, load_order, must_be_pending
from apps.sales_order.schemas.orders import LineIn, OrderIn, OrderOut, OrderPatchIn, OrderRefIn
from apps.sales_order.totals import line_amount, totals
from base.attempts import attempt_of, done_before
from base.business import business_zone
from base.operations import call
from base.queries.people import acting_name

PRODUCT_GONE = _("“%(name)s” is no longer sold: take it out of the order.")
PRODUCT_UNKNOWN = _("A product of the order is no longer sold: take it out of the order.")
CUSTOMER_GONE = _("That customer is not in this business.")
DELIVERY_PAST = _("The delivery cannot be before today.")
SAVED_REUSED = _(
    "Order %(number)s was already saved, as it was before your latest changes. Find it in Orders: saving it again makes "
    "another one."
)
SATURDAY = 5


def today() -> dt.date:
    return timezone.localdate(timezone=business_zone())


def next_weekday(day: dt.date) -> dt.date:
    following = day + dt.timedelta(days=1)
    while following.weekday() >= SATURDAY:
        following += dt.timedelta(days=1)
    return following


def delivery_day(asked: dt.date | None) -> dt.date:
    if asked is None:
        return next_weekday(today())
    if asked < today():
        raise InvalidPayload(str(DELIVERY_PAST), code="invalid_field", fields={"delivery_date": str(DELIVERY_PAST)})
    return asked


def customer_name(ctx: OperationContext, customer_id: UUID) -> str:
    try:
        return call(ctx, "customer.customer.detail", {"id": str(customer_id)}).name
    except NotFound:
        raise InvalidPayload(str(CUSTOMER_GONE), code="invalid_field", fields={"customer_id": str(CUSTOMER_GONE)}) from None


def _gone(index: int, name: str | None) -> Conflict:
    message = str(PRODUCT_GONE) % {"name": name} if name else str(PRODUCT_UNKNOWN)
    return Conflict(message, code="sales_order.product_gone", fields={f"lines.{index}.product_id": message})


def on_sale(ctx: OperationContext, index: int, product_id: UUID, kept_name: str | None = None):
    """The product of the line at ``index``, or its line refused as no longer sold; one deleted from Inventory is named
    by ``kept_name``, the name the order keeps of it, when there is one."""
    try:
        product = call(ctx, "inventory.product.get", {"id": str(product_id)})
    except NotFound:
        raise _gone(index, kept_name) from None
    if not product.is_active:
        raise _gone(index, product.name)
    return product


def _discount(line: LineIn, priced: Priced) -> dict:
    """The line's discount, the rule it comes from and whether it was typed: the one typed in it prevails, also a 0."""
    if line.discount is not None:
        return {"discount": line.discount, "rule": "", "discount_typed": True}
    return {"discount": priced.discount, "rule": priced.rule or "", "discount_typed": False}


def _priced(pricer: Pricer, index: int, product, boxes: int) -> Priced:
    """The price of ``boxes`` of ``product``, or its line refused: without a tax rule for its category, saying which;
    otherwise, as no longer sold."""
    priced = pricer.price(product, boxes)
    if isinstance(priced, Unpriced):
        raise Conflict(priced.reason, code="sales_order.no_tax_rule", fields={f"lines.{index}.product_id": priced.reason})
    if priced is None:
        raise _gone(index, product.name)
    return priced


def built_lines(
    ctx: OperationContext, customer_id: UUID, lines: list[LineIn], kept: dict[UUID, str] | None = None
) -> list[SalesOrderLine]:
    """The lines as they will be kept, each priced for the customer today for its boxes, with the discount typed in it or,
    without one, its Price lists rule's; a product no longer sold, or that cannot be priced or taxed (without its tax rule,
    saying which), refuses the whole order by its line. ``kept`` names the products of an order being changed."""
    pricer = Pricer(ctx, customer_id)
    built = []
    for index, line in enumerate(lines):
        product = on_sale(ctx, index, line.product_id, (kept or {}).get(line.product_id))
        priced = _priced(pricer, index, product, line.boxes)
        sold_by_weight = weighed(product)
        built.append(
            SalesOrderLine(
                position=index + 1,
                product_id=product.id,
                name=product.name,
                sku=product.sku,
                unit=product.unit,
                boxes=line.boxes,
                weighed=sold_by_weight,
                box_weight=product.box_weight if sold_by_weight else None,
                unit_price=priced.price,
                price_quantity=priced.per,
                **_discount(line, priced),
                tax_category_key=priced.tax_category_key,
                tax_rate=priced.tax_rate,
                surcharge_rate=priced.surcharge_rate,
                amount=0,
            )
        )
    return built


def save_lines(order: SalesOrder, lines: list[SalesOrderLine]) -> None:
    """``lines`` become the order's, each with its amount, and the order's totals follow them."""
    order.lines.all().delete()
    for line in lines:
        line.order = order
        line.amount = line_amount(as_line(line))
    SalesOrderLine.objects.bulk_create(lines)
    refresh_totals(order, lines)


def refresh_totals(order: SalesOrder, lines: list[SalesOrderLine]) -> None:
    figures = totals([as_line(line) for line in lines])
    order.base_amount, order.tax_amount, order.total_amount = figures.base, figures.tax, figures.total
    order.estimated = figures.estimated


def _number(year: int) -> str:
    """The next number of ``year``: its counter raised with ``UPDATE … RETURNING`` (never a sequence)."""
    OrderCounter.objects.bulk_create([OrderCounter(year=year)], ignore_conflicts=True)
    counter = OrderCounter.objects.get(year=year)
    counter.last = F("last") + 1
    counter.save(update_fields=["last"])
    return f"P-{year}-{counter.last:04d}"


def _taken_by(ctx: OperationContext) -> dict:
    username = ctx.actor.get_username() if hasattr(ctx.actor, "get_username") else str(ctx.actor or "")
    return {"taken_by": username[:150], "taken_by_name": acting_name(ctx)[:255]}


def new_order(ctx: OperationContext, data: OrderIn, **attempt: str) -> SalesOrder:
    """An order saved pending delivery, with its event and the ``attempt`` that makes it; every check first."""
    name = customer_name(ctx, data.customer_id)
    day = delivery_day(data.delivery_date)
    lines = built_lines(ctx, data.customer_id, data.lines)
    order = SalesOrder(
        number=_number(today().year),
        customer_id=data.customer_id,
        customer_name=name[:255],
        delivery_date=day,
        note=data.note,
        **_taken_by(ctx),
        **attempt,
    )
    order.save()
    save_lines(order, lines)
    order.save()
    record_event(
        ctx,
        events.ORDER_CREATED,
        {"id": str(order.id), "number": order.number, "customer_id": str(order.customer_id), "total": order.total_amount},
    )
    return order


def made_once(before: Callable[[], SalesOrder | None], make: Callable[[], SalesOrder]) -> tuple[SalesOrder, bool]:
    """The order of an attempt, and whether it was made now: the one ``before`` finds or, without one, the one ``make``
    makes. The same attempt sent at the same time waits for its number behind the first one, and then finds it."""
    already = before()
    if already is not None:
        return already, False
    try:
        with atomic():
            return make(), True
    except IntegrityError:
        already = before()
        if already is None:
            raise
        return already, False


def _saved_before(data: OrderIn) -> SalesOrder | None:
    def reused(order: SalesOrder) -> Conflict:
        return Conflict(str(SAVED_REUSED) % {"number": order.number}, code="sales_order.attempt_key_reused")

    return done_before(data, lambda key: SalesOrder.objects.filter(attempt_key=key).first(), reused)


def changed_order(ctx: OperationContext, order: SalesOrder, data: OrderPatchIn) -> bool:
    """Changes a pending ``order`` to what ``data`` sends; whether anything changed. Every check first."""
    must_be_pending(order)
    kept = dict(order.lines.values_list("product_id", "name"))
    lines = built_lines(ctx, order.customer_id, data.lines, kept) if data.lines is not None else None
    changes = {}
    if data.delivery_date is not None and data.delivery_date != order.delivery_date:
        changes["delivery_date"] = delivery_day(data.delivery_date)
    if data.note is not None and data.note != order.note:
        changes["note"] = data.note
    for field, value in changes.items():
        setattr(order, field, value)
    if lines is not None:
        save_lines(order, lines)
    if changes or lines is not None:
        order.version += 1
        order.save()
        record_event(ctx, events.ORDER_UPDATED, {"id": str(order.id), "number": order.number})
        return True
    return False


ORDER_ASKS = {
    "en": (
        "put down 10 boxes of lager for Bar La Plaza",
        "Cervecería El Puerto wants 15 boxes of beer and 2 of tonic for Thursday",
    ),
    "es": (
        "apúntale al Bar La Plaza 10 cajas de cerveza rubia para el jueves",
        "pedido para la Cervecería El Puerto: 15 cajas de cerveza y 2 de tónica para el jueves",
    ),
}


@operation(
    "sales_order.order.create",
    kind="command",
    permission="sales_order.manage",
    input=OrderIn,
    output=OrderOut,
    expose_api=True,
    ai={
        "description": "Save a sales order, pending delivery: each line a product and its boxes (and "
        "a discount %, if any; without one, the Price lists discount rule for its boxes), priced at its price list "
        "of today, without VAT. It is delivered the next "
        "weekday unless delivery_date says another day. It issues no invoice: sales_order.order.deliver does.",
        "risk": "normal",
        "asks": ORDER_ASKS,
    },
)
def create_order(ctx: OperationContext, data: OrderIn) -> dict:
    """Saves a new sales order of a customer, pending delivery: each line a product and its boxes, priced with the
    price list of today, without VAT. A line without a discount takes the one of the Price lists rule for its boxes.
    Without delivery_date it is delivered the next weekday. It issues no invoice: sales_order.order.deliver does."""
    order, _now = made_once(lambda: _saved_before(data), lambda: new_order(ctx, data, **attempt_of(data)))
    return load_order(ctx, order)


@operation(
    "sales_order.order.update",
    kind="command",
    permission="sales_order.manage",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=OrderPatchIn,
    output=OrderOut,
    expose_api=True,
    ai={
        "description": "Change a sales order still pending delivery, by its number: its lines, its delivery day or its "
        "note. The lines sent replace all the ones it has: read it first (sales_order.order.get) and send every line that "
        "stays, with a discount only where it was typed (discount_typed). They are priced again as today.",
        "risk": "normal",
        "check": ("sales_order.order.get", "sales_order.order.check_pending"),
    },
)
def update_order(ctx: OperationContext, data: OrderPatchIn) -> dict:
    """Changes a sales order still pending delivery: its lines, its delivery day or its note. The lines sent replace
    all the ones it has, so every line that stays is sent too (sales_order.order.get gives them), with a discount
    only where it was typed (discount_typed). They are priced again as today."""
    order = find_order(data.id, data.number, lock=True)
    changed_order(ctx, order, data)
    return load_order(ctx, order)


@operation(
    "sales_order.order.cancel",
    kind="command",
    permission="sales_order.manage",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again.
    input=OrderRefIn,
    output=OrderOut,
    expose_api=True,
    ai={
        "description": "Cancel a sales order still pending delivery, by its number: it stays in the list as "
        "cancelled. An invoiced one cannot be cancelled: its invoice is corrected in Invoicing.",
        "risk": "high",
        "check": ("sales_order.order.get", "sales_order.order.check_pending"),
        "asks": {
            "en": ("cancel order P-2026-0141", "Bar La Plaza does not want today's order any more"),
            "es": ("cancela el pedido P-2026-0141", "anula el pedido de hoy del Bar La Plaza"),
        },
    },
)
def cancel_order(ctx: OperationContext, data: OrderRefIn) -> dict:
    """Cancels a sales order still pending delivery. It cannot be undone: it stays in the list as cancelled. An
    invoiced one cannot be cancelled: its invoice is corrected in Invoicing."""
    order = find_order(data.id, data.number, lock=True)
    must_be_pending(order)
    order.status = SalesOrder.Status.CANCELLED
    order.save(update_fields=["status", "updated_at"])
    record_event(ctx, events.ORDER_CANCELLED, {"id": str(order.id), "number": order.number})
    return load_order(ctx, order)

