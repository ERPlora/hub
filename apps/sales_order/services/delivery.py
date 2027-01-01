"""Deliver and invoice an order (SALES_ORDER-F06, F07): in one transaction, the order on screen is saved (or a pending
one changed to it), its lines sold by weight take their real kilos, Invoicing issues the invoice by its own operation
(on credit with its due date, or paid on the spot), the order keeps it and the event of the delivery, with what it
delivered of each product, goes to the outbox; Inventory lowers the stock with it. Anything refused leaves nothing."""

import datetime as dt

from django.utils import timezone, translation
from django.utils.translation import gettext, ngettext_lazy
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.sales_order import events
from apps.sales_order.models import SalesOrder, SalesOrderLine
from apps.sales_order.prices import no_rule, rates_today
from apps.sales_order.queries.orders import as_line, find_order, load_order
from apps.sales_order.schemas.orders import DeliverIn, OrderIn, OrderOut, OrderPatchIn
from apps.sales_order.services.orders import changed_order, made_once, new_order, on_sale, refresh_totals, today
from apps.sales_order.totals import KILO, delivered_quantity, invoiced_quantity, line_amount, net_price
from base.attempts import attempt_of, done_before
from base.business import name_per_quantity
from base.operations import call

UNWEIGHED = ngettext_lazy("%(count)d line still to weigh.", "%(count)d lines still to weigh.", "count")
CHANGED = _(
    "This order changed while it was being delivered. Nothing was invoiced: check its total and issue the invoice again."
)
KEY_REUSED = _(
    "This order was already delivered with invoice %(number)s, as it was before your latest changes. Open it in Orders: "
    "invoicing again makes another order."
)


def _reused(order: SalesOrder) -> Conflict:
    return Conflict(str(KEY_REUSED) % {"number": order.invoice_number}, code="sales_order.attempt_key_reused")


def _delivered_before(data: DeliverIn) -> SalesOrder | None:
    return done_before(data, lambda key: SalesOrder.objects.filter(attempt_key=key).first(), _reused)


def _order(ctx: OperationContext, data: DeliverIn) -> SalesOrder:
    """The order to deliver: a pending one (changed to what is on screen, if sent) or a new one, saved now."""
    if data.id is None and data.number is None:
        fields = {"customer_id": data.customer_id, "lines": data.lines, "delivery_date": data.delivery_date}
        return new_order(ctx, OrderIn(**fields, note=data.note or ""), **attempt_of(data))
    order = find_order(data.id, data.number, lock=True)
    if data.order_version not in (None, order.version):
        raise Conflict(str(CHANGED), code="sales_order.order_changed")
    change = OrderPatchIn(id=order.id, lines=data.lines, delivery_date=data.delivery_date, note=data.note)
    changed_order(ctx, order, change)
    if data.lines is None:
        # Its lines are not priced again: each product is checked to be still on sale, as a change checks it.
        for index, line in enumerate(order.lines.all()):
            on_sale(ctx, index, line.product_id, line.name)
    for field, value in attempt_of(data).items():
        setattr(order, field, value)
    return order


def _weigh(order: SalesOrder, data: DeliverIn) -> list[SalesOrderLine]:
    """The order's lines, those sold by weight with their real kilos; refused while one has none."""
    kilos = {weight.product_id: weight.kilos for weight in data.weights}
    lines = list(order.lines.all())
    missing = [line for line in lines if line.weighed and line.product_id not in kilos]
    if missing:
        message = str(UNWEIGHED % {"count": len(missing)})
        fields = {f"weights.{line.product_id}": message for line in missing}
        raise Conflict(message, code="sales_order.unweighed", fields=fields)
    weighed = [line for line in lines if line.weighed]
    for line in weighed:
        line.kilos = kilos[line.product_id]
        line.amount = line_amount(as_line(line))
    SalesOrderLine.objects.bulk_update(weighed, ["kilos", "amount"])
    return lines


def _vat_of_today(ctx: OperationContext, lines: list[SalesOrderLine]) -> None:
    """Each line takes the VAT rate and the equivalence surcharge its tax category has today, the ones its invoice takes;
    one without a rule here today refuses the delivery, saying which rule it misses."""
    rates = rates_today(ctx, [line.tax_category_key for line in lines])
    for index, line in enumerate(lines):
        if rates[line.tax_category_key] is None:
            reason = no_rule(ctx, line.name, line.tax_category_key)
            raise Conflict(reason, code="sales_order.no_tax_rule", fields={f"lines.{index}.product_id": reason})
        line.tax_rate, line.surcharge_rate = rates[line.tax_category_key]
    SalesOrderLine.objects.bulk_update(lines, ["tax_rate", "surcharge_rate"])


def _terms(ctx: OperationContext, data: DeliverIn) -> dict:
    """What the invoice says of its payment: on credit, its due date; in cash, that it is paid in cash."""
    if data.payment == SalesOrder.Payment.CREDIT:
        return {"due_date": (today() + dt.timedelta(days=data.days)).isoformat()}
    if data.payment == SalesOrder.Payment.CASH:
        with translation.override(ctx.language):
            return {"payment_method": gettext("Cash")}
    return {}


def _described(line: SalesOrderLine, language: str) -> str:
    """The invoice line's words for ``line``: its product, and the boxes its price is for when that is more than one, as
    Invoicing's own catalog names such an item («Tornillo (100 ud)»)."""
    if line.price_quantity == 1:
        return line.name
    return name_per_quantity(line.name, line.price_quantity, line.unit, language=language)


def _invoice(ctx: OperationContext, order: SalesOrder, lines: list[SalesOrderLine], data: DeliverIn):
    """The invoice of the delivered order, issued by Invoicing, and paid now unless it is on credit: one line per line
    of the order, by its boxes or its kilos (by the hundred, of a price for a hundred), at its price after its
    discount."""
    rows = [
        {
            "description": _described(line, ctx.language),
            "quantity": str(invoiced_quantity(as_line(line))),
            "unit": KILO if line.weighed else "",
            "unit_price": net_price(line.unit_price, line.discount),
            "tax_category_key": line.tax_category_key,
            "product_id": str(line.product_id),
        }
        for line in lines
    ]
    invoice = call(ctx, "invoice.invoice.create", {"customer_id": str(order.customer_id), "lines": rows, **_terms(ctx, data)})
    if data.payment != SalesOrder.Payment.CREDIT:
        invoice = call(ctx, "invoice.invoice.mark_paid", {"invoice_id": str(invoice.id)})
    return invoice


def _delivered(ctx: OperationContext, order: SalesOrder, lines: list[SalesOrderLine]) -> None:
    record_event(
        ctx,
        events.ORDER_DELIVERED,
        {
            "id": str(order.id),
            "number": order.number,
            "invoice_id": str(order.invoice_id),
            "invoice_number": order.invoice_number,
            "customer_id": str(order.customer_id),
            "total": order.total_amount,
            "lines": [
                {"product_id": str(line.product_id), "quantity": str(delivered_quantity(as_line(line), line.unit))}
                for line in lines
            ],
        },
    )


@operation(
    "sales_order.order.deliver",
    kind="command",
    permission="sales_order.manage",
    input=DeliverIn,
    output=OrderOut,
    expose_api=True,
    ai={
        "description": "Deliver and invoice a sales order in one step: a pending one by its number, or a new one by "
        "its customer and lines. Invoicing issues its invoice: on credit (payment credit) it falls due in 15, 30 or "
        "60 days (days) and stays unpaid; paid on the spot (either other payment) it is marked paid. Every line sold by "
        "weight needs its real kilos (weights). Inventory then lowers the stock. An issued invoice is never edited.",
        "risk": "high",
        "check": "sales_order.order.find",
        "asks": {
            "en": ("deliver and invoice order P-2026-0142 at 30 days", "Bar La Plaza paid order P-2026-0140 in cash"),
            "es": ("entrega y factura el pedido P-2026-0142 a 30 días", "el pedido P-2026-0140 se ha cobrado en efectivo"),
        },
    },
)
def deliver_order(ctx: OperationContext, data: DeliverIn) -> dict:
    """Delivers a sales order and issues its invoice in one step: a pending order by its number, or a new one by its
    customer and lines. On credit, the invoice falls due in 15, 30 or 60 days (days) and stays unpaid; by cash or
    transfer, it is marked paid. Every line sold by weight needs its real kilos (weights). Inventory lowers the
    stock. An issued invoice is never edited."""
    order, now = made_once(lambda: _delivered_before(data), lambda: _order(ctx, data))
    if not now:
        return load_order(ctx, order)
    lines = _weigh(order, data)
    _vat_of_today(ctx, lines)
    refresh_totals(order, lines)
    invoice = _invoice(ctx, order, lines, data)
    order.status = SalesOrder.Status.INVOICED
    order.invoice_id, order.invoice_number = invoice.id, invoice.number
    order.payment, order.due_date = data.payment, invoice.due_date
    order.base_amount, order.tax_amount, order.total_amount = invoice.base_amount, invoice.tax_amount, invoice.total_amount
    order.delivered_at = timezone.now()
    order.save()
    _delivered(ctx, order, lines)
    return load_order(ctx, order)
