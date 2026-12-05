"""The lines of the charged sales, one per row: what was sold of each product, found as the sales list finds its sales."""

from live.context import OperationContext
from live.operations import AI, operation

from apps.sale.models.sales import SaleLine
from apps.sale.queries.sales import filtered_sales
from apps.sale.schemas.sales import SaleLineListIn, SaleLinePage
from base.business import currency_decimals
from base.ordering import list_order

#: What each sort stands for, then the receipt's order; the sale between them keeps apart two sales charged at once.
_LINE_SORT = {
    "created_at": ("sale__created_at", "sale_id", "position"),
    "number": ("sale__business_day", "sale__sequence", "position"),
}


def sold_line_row(line: SaleLine) -> dict:
    sale = line.sale
    return {
        "id": line.id,
        "sale_id": sale.id,
        "number": sale.number,
        "business_day": sale.business_day,
        "created_at": sale.created_at,
        "status": sale.status,
        "product_id": line.product_id,
        "name": line.name,
        "category_id": line.category_id,
        "quantity": line.quantity,
        "unit_price": line.unit_price,
        "discount_percent": line.discount_percent,
        "line_total": line.line_total,
        "staff_id": sale.staff_id,
        "currency": sale.currency,
        "currency_decimals": currency_decimals(sale.currency),
    }


@operation(
    "sale.sale_line.list",
    kind="query",
    permission="sale.view_sale",
    input=SaleLineListIn,
    output=SaleLinePage,
    expose_api=True,
    ai=AI(
        description="List the lines of the sales, one per product or service charged, newest sale first: its sale "
        "(number, business day, time, status), the product and its category, quantity, price, line discount, line "
        "total and who served the sale. Filter as the sales list: status, payment method, customer, professional, "
        "business days (inclusive) and the sale's total in cents.",
        asks={
            "en": (
                "which products did we sell yesterday, line by line?",
                "list every item sold this week",
            ),
            "es": (
                "¿qué productos se vendieron ayer, línea a línea?",
                "lista los artículos vendidos esta semana",
            ),
        },
    ),
)
def list_sold_lines(ctx: OperationContext, params: SaleLineListIn) -> dict:
    lines = SaleLine.objects.filter(sale__in=filtered_sales(ctx, params))
    order = list_order(*_LINE_SORT[params.sort], descending=params.dir == "desc")
    page = lines.select_related("sale").order_by(*order)[params.offset : params.offset + params.limit]
    return {
        "rows": [sold_line_row(line) for line in page],
        "total": lines.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
