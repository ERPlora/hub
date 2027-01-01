"""What a customer can order (SALES_ORDER-F02, F03): Inventory's products on sale, by category or search, and the ones
the customer has ordered before, most ordered first, with their last order. Each product is priced for the customer
(``prices.Pricer``) and says its stock, in boxes or in kilos, and the boxes of it the customer ordered last time."""

from collections import Counter
from decimal import Decimal
from uuid import UUID

from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.sales_order.models import SalesOrder, SalesOrderLine
from apps.sales_order.prices import Pricer, Priced, Unpriced, weighed
from apps.sales_order.schemas.catalog import CatalogIn, CatalogOut, PricesIn, PricesOut, UsualIn, UsualOut
from apps.sales_order.totals import KILO_IN
from base.operations import call

#: The products of the usual list, at most.
USUAL_MAX = 100
ON_SALE = {"is_active": True, "include_sold_out": True, "needs_tax_setup": False, "sort": "name"}


def _lines_of(customer_id: UUID):
    """The lines of the customer's orders that count (not cancelled), newest order first."""
    return (
        SalesOrderLine.objects.filter(order__customer_id=customer_id)
        .exclude(order__status=SalesOrder.Status.CANCELLED)
        .order_by("-order__created_at", "-order__id")
    )


def _last_boxes(customer_id: UUID, product_ids) -> dict[UUID, int]:
    last: dict[UUID, int] = {}
    for product_id, boxes in _lines_of(customer_id).filter(product_id__in=product_ids).values_list("product_id", "boxes"):
        last.setdefault(product_id, boxes)
    return last


def _stock(product) -> Decimal:
    """What is left: in its unit, or in kilos of a product sold by weight."""
    return product.stock / KILO_IN[product.unit] if weighed(product) else product.stock


def _figures(priced: Priced | Unpriced) -> dict:
    """What a row says of its price: none, with the rule it misses, of one that cannot be priced here yet."""
    if isinstance(priced, Unpriced):
        return {
            "price": None,
            "price_quantity": Decimal(1),
            "discount": Decimal(0),
            "rule": None,
            "tax_rate": None,
            "surcharge_rate": None,
        }
    return {
        "price": priced.price,
        "price_quantity": priced.per,
        "discount": priced.discount,
        "rule": priced.rule,
        "tax_rate": priced.tax_rate,
        "surcharge_rate": priced.surcharge_rate,
    }


def _row(product, priced: Priced | Unpriced, last: int | None) -> dict:
    stock = _stock(product)
    tracked = product.tracks_stock
    threshold = product.low_stock_threshold / KILO_IN[product.unit] if weighed(product) else product.low_stock_threshold
    return {
        "product_id": product.id,
        "name": product.name,
        "sku": product.sku,
        "category_ids": product.category_ids,
        "unit": product.unit,
        "weighed": weighed(product),
        "box_weight": product.box_weight if weighed(product) else None,
        **_figures(priced),
        "no_tax_rule": priced.reason if isinstance(priced, Unpriced) else "",
        "tax_category_key": priced.tax_category_key,
        "tracks_stock": tracked,
        "stock": stock,
        "low_stock": tracked and 0 < stock <= threshold,
        "out_of_stock": tracked and stock <= 0,
        "last_boxes": last,
        "image_url": product.image_url,
    }


def _priced_rows(
    ctx: OperationContext, customer_id: UUID, products: list, boxes: dict[UUID, int] | None = None
) -> tuple[list[dict], str | None]:
    """The rows of ``products`` priced for the customer, each for its ``boxes`` (a box, or a kilo of one sold by weight,
    without them), or without price when its tax category has no rule here yet, and the price list that priced any of
    them."""
    pricer = Pricer(ctx, customer_id)
    last = _last_boxes(customer_id, [product.id for product in products])
    rows, price_list = [], None
    for product in products:
        priced = pricer.price(product, (boxes or {}).get(product.id))
        if priced is None:
            continue
        if isinstance(priced, Priced):
            price_list = price_list or priced.price_list
        rows.append(_row(product, priced, last.get(product.id)))
    return rows, price_list


@operation(
    "sales_order.order.catalog",
    kind="query",
    permission="sales_order.view",
    input=CatalogIn,
    output=CatalogOut,
)
def catalog(ctx: OperationContext, params: CatalogIn) -> dict:
    """The products a customer can order, by category or by part of their name or SKU, each at the price that
    customer pays. The price is that of one box, without VAT, and comes with its VAT rate, its stock and the boxes
    the customer ordered last time; sales_order.order.prices prices several boxes."""
    asked = {"search": params.search, "category_id": str(params.category_id) if params.category_id else None}
    page = call(
        ctx,
        "inventory.product.list",
        {**ON_SALE, **{key: value for key, value in asked.items() if value}, "limit": params.limit, "offset": params.offset},
    )
    rows, price_list = _priced_rows(ctx, params.customer_id, list(page.rows))
    categories = call(ctx, "inventory.category.list", {"limit": 100}).rows
    return {
        "price_list": price_list,
        "rows": rows,
        "total": page.total,
        "limit": params.limit,
        "offset": params.offset,
        "categories": [{"id": category.id, "name": category.name} for category in categories],
    }


def _on_sale(ctx: OperationContext, product_id: UUID):
    try:
        product = call(ctx, "inventory.product.get", {"id": str(product_id)})
    except NotFound:
        return None
    return product if product.is_active and not product.needs_tax_setup else None


def _last_order(customer_id: UUID) -> dict | None:
    order = SalesOrder.objects.filter(customer_id=customer_id).exclude(status=SalesOrder.Status.CANCELLED).first()
    if order is None:
        return None
    lines = [{"product_id": line.product_id, "boxes": line.boxes} for line in order.lines.all()]
    return {"id": order.id, "number": order.number, "created_at": order.created_at, "lines": lines}


@operation(
    "sales_order.order.usual",
    kind="query",
    permission="sales_order.view",
    input=UsualIn,
    output=UsualOut,
)
def usual(ctx: OperationContext, params: UsualIn) -> dict:
    """What a customer usually orders, the most ordered first at today's price, and their last order, to repeat it.
    last_order is their latest one not cancelled, with each product and its boxes: sending those lines to
    sales_order.order.create orders the same again at today's prices. A product no longer sold is left out of rows
    and has to be left out of the new order."""
    times = Counter(_lines_of(params.customer_id).values_list("product_id", flat=True))
    products = [product for product_id, _count in times.most_common(USUAL_MAX) if (product := _on_sale(ctx, product_id))]
    products.sort(key=lambda product: (-times[product.id], product.name.casefold()))
    rows, price_list = _priced_rows(ctx, params.customer_id, products)
    return {"price_list": price_list, "last_order": _last_order(params.customer_id), "rows": rows}


@operation(
    "sales_order.order.prices",
    kind="query",
    permission="sales_order.view",
    input=PricesIn,
    output=PricesOut,
)
def prices(ctx: OperationContext, params: PricesIn) -> dict:
    """What given products cost a customer for a number of boxes of each, without VAT. The price is the volume one
    those boxes reach and, apart, comes the discount of its Price lists rule. A product that is no longer sold or
    has no tax rule is left out. It saves nothing."""
    products = [product for product_id in params.product_ids if (product := _on_sale(ctx, product_id))]
    rows, _price_list = _priced_rows(ctx, params.customer_id, products, dict(zip(params.product_ids, params.boxes, strict=True)))
    # One that cannot be priced is no new price for the order on screen, which keeps the one it has.
    return {"rows": [row for row in rows if row["price"] is not None]}
