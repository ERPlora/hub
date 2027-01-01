"""The rate each tax category gives an item of a document on its date (INVOICE-F03, INVOICE-F47), which its sheet asks
for as it is written. Saving the document prices its items by these same rules (``manual_figures.item_key``)."""

from live.context import OperationContext
from live.operations import operation

from apps.invoice.schemas.category_rates import CategoryRatesIn, CategoryRatesOut
from apps.tax.queries.resolution import resolve_tax


@operation(
    "invoice.invoice.category_rates",
    kind="query",
    permission="invoice.add_invoice",
    input=CategoryRatesIn,
    output=CategoryRatesOut,
)
def category_rates(ctx: OperationContext, params: CategoryRatesIn) -> dict:
    """The rate and the equivalence surcharge that tax categories, by their keys, give an item of an invoice on its
    date. Without a date, today's; none where no tax rule applies that day."""
    return {"rates": [_rate(key, resolve_tax(category_key=key, on=params.date)) for key in params.categories]}


def _rate(key: str, resolution) -> dict:
    return {
        "tax_category_key": key,
        "tax_rate": resolution.root.rate_pct if resolution else None,
        "surcharge_rate": resolution.surcharge_pct if resolution else 0,
    }
