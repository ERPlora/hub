"""What Invoicing reads of a sale to issue its document (INVOICE-F01, F02, F06, F07), asked by name: the sale as it
was charged and what each line was worth at its own price before any discount; and of a refund to issue its rectifying
invoice (INVOICE-F09): the refund, what comes back and what its sale gave back until then."""

from fractions import Fraction

from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.sale import pricing
from apps.sale.models.orders import OrderLine
from apps.sale.models.refunds import Refund
from apps.sale.models.sales import SaleLine
from apps.sale.queries.records import REFUND_NOT_FOUND
from apps.sale.queries.sales import find_sale
from apps.sale.schemas.invoice_source import InvoiceSourceOut, RefundInvoiceSourceOut
from apps.sale.schemas.refunds import RefundRefIn
from apps.sale.schemas.sales import SaleRefIn


def _undiscounted(line: SaleLine, order_line: OrderLine | None) -> int:
    """What a charged line was worth at its own price before any discount, in the sale's price mode (with or without
    VAT); a comp or a line a voucher pays was worth nothing to begin with."""
    if line.is_gift or line.voucher_session_id is not None:
        return 0
    if order_line is not None:
        ratio = pricing.price_ratio(
            line.quantity,
            (order_line.unit_factor_num, order_line.unit_factor_den),
            (order_line.pricing_factor_num, order_line.pricing_factor_den),
            line.price_quantity,
        )
    else:
        ratio = Fraction(line.quantity) / Fraction(line.price_quantity)
    return pricing.line_amount(line.unit_price, ratio)


def _charged(line: SaleLine) -> dict:
    return {
        "id": line.id,
        "name": line.name,
        "quantity": line.quantity,
        "unit": line.unit,
        "line_total": line.line_total,
        "tax_category_key": line.tax_category_key,
        "tax_rate": line.tax_rate,
        "tax_country_code": line.tax_country_code,
        "tax_region_code": line.tax_region_code,
        "tax_rule_id": line.tax_rule_id,
        "tax_components": line.tax_components,
    }


def _line(line: SaleLine, order_line: OrderLine | None) -> dict:
    return {
        **_charged(line),
        "net_amount": line.net_amount,
        "tax_amount": line.tax_amount,
        "undiscounted": _undiscounted(line, order_line),
        "product_id": line.product_id,
        "service_id": line.service_id,
    }


@operation(
    "sale.sale.invoice_source",
    # A command although it writes nothing: the sale's row stays locked until the issue that asked for it ends, so a
    # void or a refund of the sale waits for its document. A query could not hold it: it runs read-only, and inside
    # another operation its savepoint is rolled back, which lets the lock go.
    kind="command",
    # Declared by no role: only the system context (``*``) holds it, as Invoicing issues a sale's document.
    permission="sale.read_invoice_source",
    input=SaleRefIn,
    output=InvoiceSourceOut,
    ai=INTERNAL,
)
def invoice_source(ctx: OperationContext, data: SaleRefIn) -> dict:
    sale = find_sale(data.sale_id, data.sale, lock=True)
    lines = list(sale.lines.order_by("position", "id"))
    order_lines = OrderLine.objects.in_bulk({line.order_line_id for line in lines if line.order_line_id})
    return {
        "id": sale.id,
        "number": sale.number,
        "business_day": sale.business_day,
        "charged_at": sale.created_at,
        "charged_by": sale.created_by,
        "staff_id": sale.staff_id,
        "currency": sale.currency,
        "tax_included": sale.tax_included,
        "total": sale.total,
        "document_type": sale.document_type,
        "customer_id": sale.customer_id,
        "customer_name": sale.customer_name,
        "invoice_status": sale.invoice_status,
        "status": sale.status,
        "voided_at": sale.voided_at,
        "void_reason": sale.void_reason,
        "void_invoice_status": sale.void_invoice_status,
        "lines": [_line(line, order_lines.get(line.order_line_id)) for line in lines],
    }


@operation(
    "sale.refund.invoice_source",
    # A command although it writes nothing, as ``sale.sale.invoice_source``: the refund's sale stays locked until the
    # rectifying invoice that asked for it is issued, as the refund itself locked it.
    kind="command",
    permission="sale.read_invoice_source",
    input=RefundRefIn,
    output=RefundInvoiceSourceOut,
    ai=INTERNAL,
)
def refund_invoice_source(ctx: OperationContext, data: RefundRefIn) -> dict:
    refund = Refund.objects.filter(pk=data.refund_id).first()
    if refund is None:
        raise NotFound(str(REFUND_NOT_FOUND), code="sale.refund_not_found")
    sale = find_sale(refund.sale_id, None, lock=True)
    returned = refund.lines.select_related("sale_line").order_by("sale_line__position", "id")
    return {
        "id": refund.id,
        "reason": refund.reason,
        "created_at": refund.created_at,
        "total": refund.total,
        "invoice_status": refund.invoice_status,
        "sale_id": sale.id,
        "sale_number": sale.number,
        "sale_total": sale.total,
        "returned_until_now": sum(
            item.total
            for item in sale.refunds.all()
            if (item.created_at, item.id.int) <= (refund.created_at, refund.id.int)
        ),
        "lines": [{"quantity": item.quantity, "sale_line": _charged(item.sale_line)} for item in returned],
    }
