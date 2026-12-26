"""What the sheet of a quote reads to be written (INVOICE-F36, INVOICE-F47), with the permissions of quotes.

The manual invoice's reads of the same things ask for issuing or seeing invoices, which a role of the business's own that
only makes quotes lacks. Each read here answers with their very same body; none is an assistant tool.
"""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.invoice.queries import catalog, category_rates, invoices, issuer
from apps.invoice.schemas.catalog import CatalogItemListIn, CatalogItemsOut
from apps.invoice.schemas.category_rates import CategoryRatesIn, CategoryRatesOut
from apps.invoice.schemas.invoices import LineDefaultsIn, LineDefaultsOut
from apps.invoice.schemas.issuer import IssuerGetIn, IssuerOut


@operation(
    "invoice.quote.line_defaults",
    kind="query",
    permission="invoice.add_quote",
    input=LineDefaultsIn,
    output=LineDefaultsOut,
    ai=INTERNAL,
)
def quote_line_defaults(ctx: OperationContext, params: LineDefaultsIn) -> dict:
    return invoices.line_defaults.fn(ctx, params)


@operation(
    "invoice.quote.category_rates",
    kind="query",
    permission="invoice.add_quote",
    input=CategoryRatesIn,
    output=CategoryRatesOut,
    ai=INTERNAL,
)
def quote_category_rates(ctx: OperationContext, params: CategoryRatesIn) -> dict:
    return category_rates.category_rates.fn(ctx, params)


@operation(
    "invoice.quote.catalog",
    kind="query",
    permission="invoice.add_quote",
    input=CatalogItemListIn,
    output=CatalogItemsOut,
    ai=INTERNAL,
)
def quote_catalog(ctx: OperationContext, params: CatalogItemListIn) -> dict:
    return catalog.list_catalog_items.fn(ctx, params)


@operation(
    "invoice.quote.issuer",
    kind="query",
    permission="invoice.view_quote",
    input=IssuerGetIn,
    output=IssuerOut,
    ai=INTERNAL,
)
def quote_issuer(ctx: OperationContext, params: IssuerGetIn) -> dict:
    return issuer.get_issuer.fn(ctx, params)
