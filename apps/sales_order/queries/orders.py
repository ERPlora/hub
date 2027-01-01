"""The orders (SALES_ORDER-F08) and one order (F09), and how an order reads: what every operation answers with."""

from uuid import UUID

from django.db.models import F, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, operation

from apps.sales_order.models import SalesOrder, SalesOrderLine
from apps.sales_order.prices import rates_today
from apps.sales_order.schemas.orders import OrderListIn, OrderOut, OrderPage, OrderRefIn
from apps.sales_order.totals import Line, totals
from base.operations import answer_if_on
from base.text_search import contains_text

GONE = _("This order no longer exists.")
NOT_PENDING = _("This order is no longer pending delivery.")
ROW_FIELDS = (
    "id", "number", "status", "customer_id", "customer_name", "taken_by_name", "created_at", "delivery_date",
    "total_amount", "estimated", "invoice_number",
)  # fmt: skip
#: The tie-break of every order of the list: the newest first.
NEWEST = [F("created_at").desc(), F("id").desc()]


def find_order(order_id: UUID | None, number: str | None, *, lock: bool = False) -> SalesOrder:
    """The order of the id or, without it, of the number (in any case); its row locked for a write."""
    orders = SalesOrder.objects.select_for_update() if lock else SalesOrder.objects.all()
    found = orders.filter(pk=order_id).first() if order_id else orders.filter(number__iexact=number).first()
    if found is None:
        raise NotFound(str(GONE))
    return found


def must_be_pending(order: SalesOrder) -> None:
    if order.status != SalesOrder.Status.PENDING:
        raise Conflict(str(NOT_PENDING), code="sales_order.order_not_pending")


def as_line(line: SalesOrderLine) -> Line:
    return Line(
        boxes=line.boxes,
        unit_price=line.unit_price,
        price_quantity=line.price_quantity,
        tax_rate=line.tax_rate,
        surcharge_rate=line.surcharge_rate,
        discount=line.discount,
        weighed=line.weighed,
        box_weight=line.box_weight,
        kilos=line.kilos,
    )


def payment_status(ctx: OperationContext, order: SalesOrder) -> str | None:
    """How its invoice is paid today, as Invoicing says it; none before it is invoiced, or for whoever does not see its
    invoice: without Invoicing's permission, or an employee who did not issue it, whom Invoicing answers it is not
    found."""
    if order.invoice_id is None:
        return None
    try:
        invoice = answer_if_on(ctx, "invoice.invoice.get", {"invoice_id": str(order.invoice_id)})
    except NotFound:
        return None
    if invoice is None:
        return None
    if invoice.status == "issued":
        return "overdue" if invoice.overdue else "due"
    return invoice.status


def with_vat_of_today(ctx: OperationContext, lines: list[SalesOrderLine]) -> bool:
    """``lines``, of a pending order, read with the VAT rate and the equivalence surcharge their tax category has today,
    the ones their invoice will take, and whether any changed since the order was taken; one whose category has no rule
    today keeps its own, and the delivery says which rule it misses. Whoever does not see Taxes reads them as they were
    taken. Nothing is saved."""
    try:
        rates = rates_today(ctx, [line.tax_category_key for line in lines])
    except PermissionDenied:
        return False
    changed = [
        line for line in lines if rates[line.tax_category_key] not in (None, (line.tax_rate, line.surcharge_rate))
    ]
    for line in changed:
        line.tax_rate, line.surcharge_rate = rates[line.tax_category_key]
    return bool(changed)


def load_order(ctx: OperationContext, order: SalesOrder) -> dict:
    """The order as ``OrderOut`` reads it: its lines and its VAT by rate, as the lines say them now, and how its
    invoice is paid today. A pending one adds up with today's VAT, as its invoice will."""
    lines = list(order.lines.all())
    pending = order.status == SalesOrder.Status.PENDING
    changed = pending and with_vat_of_today(ctx, lines)
    figures = totals([as_line(line) for line in lines])
    base, tax, total = (figures.base, figures.tax, figures.total) if pending else (order.base_amount, order.tax_amount, order.total_amount)
    return {
        **{field: getattr(order, field) for field in (*ROW_FIELDS, "note", "invoice_id", "payment", "due_date")},
        "payment_status": payment_status(ctx, order),
        "updated_at": order.updated_at,
        "version": order.version,
        "base_amount": base,
        "tax_amount": tax,
        "total_amount": total,
        "tax_changed": changed,
        "to_weigh": figures.to_weigh,
        "rates": [vars(rate) for rate in figures.rates],
        "lines": lines,
    }


def _filtered(params: OrderListIn) -> QuerySet[SalesOrder]:
    orders = SalesOrder.objects.all()
    if params.search:
        orders = orders.filter(contains_text(params.search.strip(), "number", "customer_name"))
    if params.status:
        orders = orders.filter(status=params.status)
    if params.customer_id:
        orders = orders.filter(customer_id=params.customer_id)
    return orders


@operation(
    "sales_order.order.list",
    kind="query",
    permission="sales_order.view",
    input=OrderListIn,
    output=OrderPage,
    expose_api=True,
)
def list_orders(ctx: OperationContext, params: OrderListIn) -> dict:
    """Lists the sales orders, the newest first, by part of their number or their customer's name, by status or by
    customer. Each has its delivery day, its sales rep, its total with VAT and its invoice; the whole order is
    sales_order.order.get. By customer, the first one is their latest order, a cancelled one too; to repeat what
    they last ordered, sales_order.order.usual."""
    column = F(params.sort).desc() if params.dir == "desc" else F(params.sort).asc()
    orders = _filtered(params).order_by(column, *NEWEST)
    return {
        "rows": list(orders.values(*ROW_FIELDS)[params.offset : params.offset + params.limit]),
        "total": orders.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "sales_order.order.get",
    kind="query",
    permission="sales_order.view",
    input=OrderRefIn,
    output=OrderOut,
    expose_api=True,
    ai={
        "description": "One sales order by its number or id: its customer, days, sales rep, note, its "
        "lines (boxes, kilos of what is sold by weight, price without VAT, discount, amount), its VAT by rate, its "
        "total and, once invoiced, its invoice and how it is paid.",
        "asks": {
            "en": ("what is in order 142?", "show me the last order of Cervecería El Puerto"),
            "es": ("¿qué lleva el pedido 142?", "enséñame el último pedido de la Cervecería El Puerto"),
        },
    },
)
def get_order(ctx: OperationContext, params: OrderRefIn) -> dict:
    """One sales order, by its number or its id: its customer, days, sales rep, note, lines, VAT by rate, total and
    status. A line has its boxes, the kilos of what is sold by weight, its price without VAT, its discount and its
    amount. Once invoiced it also has its invoice and how it is paid."""
    return load_order(ctx, find_order(params.id, params.number))


@operation(
    "sales_order.order.check_pending",
    kind="query",
    permission="sales_order.manage",
    input=OrderRefIn,
    output=OrderOut,
    ai=INTERNAL,
)
def check_pending(ctx: OperationContext, params: OrderRefIn) -> dict:
    """The order a change or a cancellation names, refused as they refuse it once it is no longer pending: what the
    assistant checks before their card."""
    order = find_order(params.id, params.number)
    must_be_pending(order)
    return load_order(ctx, order)
