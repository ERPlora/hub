"""What Invoicing reads of a sale to issue its document (INVOICE-F01, F02, F06), asked by name: the sale as it was
charged and what each line was worth at its own price before any discount."""

from fractions import Fraction

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.sale import pricing
from apps.sale.models.orders import OrderLine
from apps.sale.models.sales import SaleLine
from apps.sale.queries.sales import find_sale
from apps.sale.schemas.invoice_source import InvoiceSourceOut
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


def _line(line: SaleLine, order_line: OrderLine | None) -> dict:
    return {
        "id": line.id,
        "name": line.name,
        "quantity": line.quantity,
        "net_amount": line.net_amount,
        "tax_amount": line.tax_amount,
        "line_total": line.line_total,
        "undiscounted": _undiscounted(line, order_line),
        "tax_category_key": line.tax_category_key,
        "tax_rate": line.tax_rate,
        "tax_country_code": line.tax_country_code,
        "tax_region_code": line.tax_region_code,
        "tax_rule_id": line.tax_rule_id,
        "tax_components": line.tax_components,
        "product_id": line.product_id,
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
        "currency": sale.currency,
        "tax_included": sale.tax_included,
        "total": sale.total,
        "document_type": sale.document_type,
        "customer_id": sale.customer_id,
        "customer_name": sale.customer_name,
        "invoice_status": sale.invoice_status,
        "lines": [_line(line, order_lines.get(line.order_line_id)) for line in lines],
    }
