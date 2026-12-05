"""The catalog a quote or a manual invoice takes its items from (INVOICE-F47).

Invoicing requires neither Inventory nor Services: it asks them by name, with the writer's own permissions, and an
app that is off, absent or not theirs to read is a catalog they do not get. A price the till charges with its tax
included (Sales' setting; without Sales, as at any till) has it taken out with Taxes' own split, at today's rule of its
category, so the item ends where a typed line would start: without tax, in whole cents.
"""

from dataclasses import replace
from decimal import Decimal
from functools import cache
from heapq import merge
from itertools import islice

from live.context import OperationContext
from live.operations import get, operation

from apps.invoice.schemas.catalog import CatalogItemListIn, CatalogItemsOut
from apps.tax.queries.calculation import split_amount
from apps.tax.queries.resolution import resolve_tax
from base.business import quantity_text
from base.operations import answer_if_on

SALE_SETTINGS = "sale.settings.get"
#: What a document can take from each catalog: on sale (sold out too: a document does not hang on today's stock) and
#: with a tax category that says how it is taxed.
CATALOGS = (
    ("product", "inventory.product.list", {"is_active": True, "include_sold_out": True, "needs_tax_setup": False}),
    ("service", "service.service.list", {"status": "active"}),
)
ONE_UNIT = (Decimal(1), "ud")


@operation(
    "invoice.catalog_item.search",
    kind="query",
    permission="invoice.add_invoice",
    input=CatalogItemListIn,
    output=CatalogItemsOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which catalog items could I put on this quote for hair dye?",
                "at what price before VAT would the shampoo go on an invoice?",
            ),
            "es": (
                "busca en el catálogo el tinte para ponerlo en una partida",
                "¿a qué precio sin IVA entraría el champú en una factura?",
            ),
        },
        "description": "Search the products (Inventory) and services (Services) a quote or a manual invoice can take "
        "as an item line: each with its description, its unit_price without tax in cents and the rate and key of its "
        "tax category, as they go into a line. sources says which of the two catalogs this person can take from.",
    },
)
def list_catalog_items(ctx: OperationContext, params: CatalogItemListIn) -> dict:
    priced = _pricer(tax_included=_prices_carry_tax(ctx))
    sources, found = [], []
    for source, name, asked in CATALOGS:
        page = answer_if_on(ctx, name, {**asked, "search": params.search, "limit": params.limit})
        if page is None:
            continue
        sources.append(source)
        found.append([item for row in page.rows if (item := _item(source, row, priced, ctx.language))])
    # Each catalog keeps the order of its own list, so cutting never drops an item for one that list puts after it.
    rows = merge(*found, key=lambda item: item["description"].casefold())
    return {"sources": sources, "rows": list(islice(rows, params.limit))}


def _prices_carry_tax(ctx: OperationContext) -> bool:
    """Sales' «Prices include VAT», read as the platform: the writer needs not manage the till to be priced as it."""
    as_platform = replace(ctx, permissions=ctx.permissions | {get(SALE_SETTINGS).permission})
    settings = answer_if_on(as_platform, SALE_SETTINGS, {})
    return settings is None or settings.default_tax_included


def _pricer(*, tax_included: bool):
    """``priced(category, price)``: ``(unit price without tax, rate)`` at today's rule of the category, ``None`` when
    no rule applies to it (it could not be invoiced either). One reading of each category's rule per search."""
    resolved = cache(lambda category: resolve_tax(category_key=category))

    def priced(category: str, price: int) -> tuple[int, Decimal] | None:
        resolution = resolved(category)
        if resolution is None:
            return None
        base, _tax, _quotas = split_amount(
            price, [rule.rate_pct for rule in resolution.components], tax_included=tax_included
        )
        return base, resolution.root.rate_pct

    return priced


def _item(source: str, row, priced, language: str) -> dict | None:
    figures = priced(row.tax_category_key, row.price)
    if figures is None:
        return None
    unit_price, tax_rate = figures
    return {
        "source": source,
        "id": row.id,
        "description": row.name if source == "service" else _per_quantity(row, language),
        "sku": row.sku,
        "unit_price": unit_price,
        "tax_rate": tax_rate,
        "tax_category_key": row.tax_category_key,
    }


def _per_quantity(product, language: str) -> str:
    """A product's name, and the quantity its price is for when that is not one unit: «Saffron (100 g)»."""
    if (product.price_quantity, product.pricing_unit) == ONE_UNIT:
        return product.name
    return f"{product.name} ({quantity_text(product.price_quantity, language=language)} {product.pricing_unit})"
