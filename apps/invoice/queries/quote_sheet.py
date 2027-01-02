"""What the sheet of a quote reads to be written (INVOICE-F36, INVOICE-F47), with the permissions of quotes.

The manual invoice's reads of the same things ask for issuing or seeing invoices, which a role of the business's own that
only makes quotes lacks. Each read here answers with their very same body.
"""

from live.context import OperationContext
from live.operations import operation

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
)
def quote_line_defaults(ctx: OperationContext, params: LineDefaultsIn) -> dict:
    """The rate a line of a quote starts with when its rate is typed by hand: the territory's general one, or none when it
    has no rule of its own."""
    return invoices.line_defaults.fn(ctx, params)


@operation(
    "invoice.quote.category_rates",
    kind="query",
    permission="invoice.add_quote",
    input=CategoryRatesIn,
    output=CategoryRatesOut,
)
def quote_category_rates(ctx: OperationContext, params: CategoryRatesIn) -> dict:
    """The rate and the equivalence surcharge that tax categories, by their keys, give an item of a quote on its date.
    Without a date, today's; none where no tax rule applies that day."""
    return category_rates.category_rates.fn(ctx, params)


@operation(
    "invoice.quote.catalog",
    kind="query",
    permission="invoice.add_quote",
    input=CatalogItemListIn,
    output=CatalogItemsOut,
)
def quote_catalog(ctx: OperationContext, params: CatalogItemListIn) -> dict:
    """The products and the services an item of a quote can take, for whoever makes quotes and issues no invoices. Each
    comes with its price before tax and the key and rate of its tax category."""
    return catalog.list_catalog_items.fn(ctx, params)


@operation(
    "invoice.quote.issuer",
    kind="query",
    permission="invoice.view_quote",
    input=IssuerGetIn,
    output=IssuerOut,
)
def quote_issuer(ctx: OperationContext, params: IssuerGetIn) -> dict:
    """The business's legal name, tax ID, address and payment details as its quotes print them, for whoever sees quotes and
    no invoices."""
    return issuer.get_issuer.fn(ctx, params)
