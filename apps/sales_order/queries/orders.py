"""The orders (SALES_ORDER-F08) and one order (F09), and how an order reads: what every operation answers with."""

from uuid import UUID

from django.db.models import F, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.sales_order.models import SalesOrder, SalesOrderLine
from apps.sales_order.schemas.orders import OrderListIn, OrderOut, OrderPage, OrderRefIn
from apps.sales_order.totals import Line, totals
from base.text_search import contains_text

GONE = _("This order no longer exists.")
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


def as_line(line: SalesOrderLine) -> Line:
    return Line(
        boxes=line.boxes,
        unit_price=line.unit_price,
        tax_rate=line.tax_rate,
        discount=line.discount,
        weighed=line.weighed,
        box_weight=line.box_weight,
        kilos=line.kilos,
    )


def load_order(order: SalesOrder) -> dict:
    """The order as ``OrderOut`` reads it: its lines and its VAT by rate, as the lines say them now."""
    lines = list(order.lines.all())
    figures = totals([as_line(line) for line in lines])
    return {
        **{field: getattr(order, field) for field in (*ROW_FIELDS, "note", "invoice_id", "payment", "due_date")},
        "updated_at": order.updated_at,
        "base_amount": order.base_amount,
        "tax_amount": order.tax_amount,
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
    ai={
        "description": "List the sales orders, newest first: number, customer, sales rep, delivery day, total and "
        "status (pending delivery, invoiced or cancelled), with a search by number or customer and a status filter.",
        "asks": {
            "en": ("which orders are still to be delivered?", "show me Bar La Plaza's orders"),
            "es": ("¿qué pedidos quedan por entregar?", "enséñame los pedidos del Bar La Plaza"),
        },
    },
)
def list_orders(ctx: OperationContext, params: OrderListIn) -> dict:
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
        "description": "One sales order by its number (P-2026-0142) or id: its customer, days, sales rep, note, its "
        "lines (boxes, kilos of what is sold by weight, price without VAT, discount, amount), its VAT by rate, its "
        "total and, once invoiced, its invoice and how it is paid.",
        "asks": {
            "en": ("what does order P-2026-0142 have?", "show me the last order of Cervecería El Puerto"),
            "es": ("¿qué lleva el pedido P-2026-0142?", "¿qué se apuntó en el pedido 142?"),
        },
    },
)
def get_order(ctx: OperationContext, params: OrderRefIn) -> dict:
    return load_order(find_order(params.id, params.number))
