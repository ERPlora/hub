"""What the sheet of a quote reads to be written (INVOICE-F36, INVOICE-F47), with the permissions of quotes.

The rate a typed line starts with, the catalog and the issuer are the manual invoice's reads, which ask for issuing or
seeing invoices: a role of the business's own that makes quotes and issues no invoices, as a sales rep's, would write
its quotes without them. Each one here answers with the very same body. They are no assistant tools: those of the
invoice's sheet already are.
"""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.invoice.queries import catalog, invoices, issuer
from apps.invoice.schemas.catalog import CatalogItemListIn, CatalogItemsOut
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
