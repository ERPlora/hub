"""The lines of the charged sales, one per row: what was sold of each product, found as the sales list finds its sales
and searched by what was sold.

Reports reads them whole to calculate what sells most, and integrations through the API: a page of 100 lines would
answer that question from a part of the data."""

from decimal import Decimal

from live.context import OperationContext
from live.operations import operation

from apps.sale.models.sales import SaleLine
from apps.sale.queries.figures import line_quantity_of, line_revenue_of, lines_left
from apps.sale.queries.sales import filtered_sales, returned_by_line
from apps.sale.schemas.sales import SaleLineListIn, SaleLinePage
from base.business import currency_decimals
from base.ordering import list_order
from base.text_search import contains_text

#: What each sort stands for, then the receipt's order; the sale between them keeps apart two sales charged at once.
_LINE_SORT = {
    "created_at": ("sale__created_at", "sale_id", "position"),
    "number": ("sale__business_day", "sale__sequence", "position"),
}


def sold_line_row(line: SaleLine, revenue: int, sold_quantity: Decimal) -> dict:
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
        "revenue": revenue,
        "sold_quantity": sold_quantity,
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
)
def list_sold_lines(ctx: OperationContext, params: SaleLineListIn) -> dict:
    """The products and services sold, one row per line of a sale, a page at a time: the sale's number and day,
    quantity, price and amount, less what came back. Searched by name, sale number or customer, with the same filters
    as sale.sale.list. It says when and where something went; a page is never added up for what sells best, which
    Reports calculates over every line."""
    # The search finds lines, not sales: a product's name finds only its lines, a sale's number or customer all of its.
    # The sales list's own search, which finds sales, is ``sale_search``.
    sales = filtered_sales(ctx, params.model_copy(update={"search": params.sale_search}))
    lines = SaleLine.objects.filter(sale__in=sales)
    if params.search:
        lines = lines.filter(contains_text(params.search.strip(), "name", "sale__number", "sale__customer_name"))
    order = list_order(*_LINE_SORT[params.sort], descending=params.dir == "desc")
    page = list(lines.select_related("sale").order_by(*order)[params.offset : params.offset + params.limit])
    sales_of_page = {line.sale_id for line in page}
    left, returned = lines_left(sales_of_page), returned_by_line(*sales_of_page)
    return {
        "rows": [sold_line_row(line, line_revenue_of(line, left), line_quantity_of(line, returned)) for line in page],
        "total": lines.count(),
        "limit": params.limit,
        "offset": params.offset,
    }
