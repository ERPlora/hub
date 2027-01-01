"""The catalog a quote or a manual invoice takes its items from (INVOICE-F47).

Invoicing requires neither Inventory nor Services: it asks them by name, with the writer's own permissions, and an
app that is off, absent or not theirs to read is a catalog they do not get; one that is not on is named, so nobody takes
its catalog for an empty one. A price the till charges with its tax
included (Sales' setting; without Sales, as at any till) has it taken out with Taxes' own split, at today's rule of its
category, so the item ends where a typed line would start: without tax, in whole cents. One whose category has no rule
is found too, without figures (nothing says how much tax its price carries) and with the reason.
"""

from decimal import Decimal
from functools import cache
from heapq import merge
from itertools import islice

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import get as get_operation
from live.operations import operation

from apps.invoice.schemas.catalog import CatalogItemListIn, CatalogItemsOut
from apps.tax.queries.calculation import split_amount
from apps.tax.queries.categories import tax_category_name
from apps.tax.queries.resolution import resolve_tax
from base.api_keys import reading_on_the_way
from base.business import name_per_quantity
from base.operations import answer_if_on, prices_carry_tax

SALE_SETTINGS = "sale.settings.get"
#: What a document can take from each catalog: on sale (sold out too: a document does not hang on today's stock) and
#: with a tax category that says how it is taxed.
CATALOGS = (
    ("product", "inventory.product.list", {"is_active": True, "include_sold_out": True, "needs_tax_setup": False}),
    ("service", "service.service.list", {"status": "active"}),
)
APP = "base.app.get"
TURN_ON = "base.app.enable"
ONE_UNIT = (Decimal(1), "ud")
NO_RULE_YET = _(
    "“%(name)s” cannot be added yet: no tax rule applies to its tax category “%(category)s” here. "
    "Create its rule in Taxes › Rules."
)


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
        "tax category, as they go into a line; one no tax rule applies to comes without price or rate, and "
        "no_tax_rule says what is missing. sources says which of the two catalogs this person can take from. "
        "apps_not_on says which of the two apps is not on in this business, with its name and what it is for: nothing "
        "of it was searched, so say that app keeps its products or services and that it is not on, never "
        "that there are none, that the catalog is empty or that they are created elsewhere. With may_turn_on=true, turn "
        "it on with base.app.enable, which asks the person before it does (search for that tool if you do not have "
        "it). With may_turn_on=false, do not offer it: say that whoever runs the business sees to it in Apps.",
    },
)
def list_catalog_items(ctx: OperationContext, params: CatalogItemListIn) -> dict:
    """Search the products (Inventory) and services (Services) a manual invoice or a quote can take as an item line,
    with their price before tax and their tax rate. An item no tax rule applies to comes without price or rate
    (no_tax_rule says why), and an app that is not on is not searched: apps_not_on names it. invoice.quote.catalog is
    the same search for whoever only makes quotes."""
    priced = _pricer(tax_included=prices_carry_tax(ctx))
    named = cache(tax_category_name)
    sources, found, not_on = [], [], []
    for source, name, asked in CATALOGS:
        page = answer_if_on(ctx, name, {**asked, "search": params.search, "limit": params.limit})
        if page is None:
            not_on += _app_not_on(ctx, name)
            continue
        sources.append(source)
        found.append([_item(source, row, priced, named, ctx.language) for row in page.rows])
    # Each catalog keeps the order of its own list, so cutting never drops an item for one that list puts after it.
    rows = merge(*found, key=lambda item: item["description"].casefold())
    return {"sources": sources, "rows": list(islice(rows, params.limit)), "apps_not_on": not_on}


def _app_not_on(ctx: OperationContext, name: str) -> list[dict]:
    """The app of the read ``name``, which gave no catalog, when that is because it is not on, as the platform tells it
    (``base.app.get``). None when the person may not read it: turning it on would not give them its catalog."""
    read = get_operation(name)
    may_read = reading_on_the_way(ctx, read).has(read.permission)
    app = answer_if_on(ctx, APP, {"app": read.app_label}) if may_read else None
    if app is None or app.state == "on":
        return []
    may_turn_on = app.state == "off" and ctx.has(get_operation(TURN_ON).permission)
    return [{"name": app.name, "summary": app.summary, "may_turn_on": may_turn_on}]


def _pricer(*, tax_included: bool):
    """``priced(category, price)``: ``(unit price without tax, rate)`` at today's rule of the category, ``None`` when
    no rule applies to it. One reading of each category's rule per search."""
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


def _item(source: str, row, priced, named, language: str) -> dict:
    figures = priced(row.tax_category_key, row.price)
    unit_price, tax_rate = figures or (None, None)
    return {
        "source": source,
        "id": row.id,
        "description": row.name if source == "service" else _per_quantity(row, language),
        "sku": row.sku,
        "unit_price": unit_price,
        "tax_rate": tax_rate,
        "tax_category_key": row.tax_category_key,
        "no_tax_rule": "" if figures else str(NO_RULE_YET) % {"name": row.name, "category": named(row.tax_category_key)},
    }


def _per_quantity(product, language: str) -> str:
    """A product's name, and the quantity its price is for when that is not one unit: «Saffron (100 g)»."""
    if (product.price_quantity, product.pricing_unit) == ONE_UNIT:
        return product.name
    return name_per_quantity(product.name, product.price_quantity, product.pricing_unit, language=language)
