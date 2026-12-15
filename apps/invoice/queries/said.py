"""What a write of Invoicing takes by the words a person said, found as that write finds it (BASE-F97): an invoice and a
quote by their number, the sale an invoice is issued from by its number of the day, and the customer an invoice or a
quote is made out to. The assistant's card names what each one finds, and the write checks it with the same read before
its card: words that fit no record, or several customers, draw no card and the model asks which one. No tool and no
route: each read takes its data by the names its writes give them, and asks the permission those writes ask."""

from dataclasses import replace

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.said import NOTHING_SAID, said_customer
from apps.invoice.queries.quotes import find_quote
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.fields import InvoiceRefIn, SaleRefIn
from apps.invoice.schemas.quotes import QuoteRefIn
from apps.invoice.schemas.said import DocumentCustomerIn, FoundOut
from base.operations import call
from base.permissions import require_any

#: What the writes that take an invoice by its number ask: emailing it, marking it paid or replacing its ticket,
#: printing it, and rectifying it.
INVOICE_WRITES = ("invoice.add_invoice", "invoice.view_invoice", "invoice.rectify_invoice")
#: Issuing an invoice, which converting a quote does too: its customer is found only for whoever may issue, a permission
#: checked inside so that the card of a quote's conversion never lends it.
ISSUING = ("invoice.add_invoice",)
SALE_GET = "sale.sale.get"
#: Invoicing a sale takes it as Sales gives it to issue its document, whoever charged it: Sales' read is asked so.
ANY_SALE = frozenset({"sale.view_sale", "sale.view_all_sales"})


@operation(
    "invoice.invoice.find",
    kind="query",
    permission=None,  # any of INVOICE_WRITES, checked below: no more than the writes it checks ask for
    input=InvoiceRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_invoice(ctx: OperationContext, data: InvoiceRefIn) -> dict:
    """The invoice a write takes by its number, among those the caller sees."""
    require_any(ctx, INVOICE_WRITES)
    invoice = find_invoice(ctx, data.invoice_id, data.number)
    return {"id": invoice.pk, "name": invoice.number}


@operation(
    "invoice.quote.find",
    kind="query",
    permission="invoice.add_quote",
    input=QuoteRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_quote(ctx: OperationContext, data: QuoteRefIn) -> dict:
    """The quote a write takes by its number."""
    quote = find_quote(data.quote_id, data.number)
    return {"id": quote.pk, "name": quote.number}


@operation(
    "invoice.invoice.sale",
    kind="query",
    permission="invoice.add_invoice",
    input=SaleRefIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_sale(ctx: OperationContext, data: SaleRefIn) -> dict:
    """The sale an invoice is issued from."""
    reader = replace(ctx, permissions=ctx.permissions | ANY_SALE)
    sale = call(reader, SALE_GET, {"sale_id": data.sale_id, "sale": data.sale})
    return {"id": sale.id, "name": sale.number}


@operation(
    "invoice.invoice.customer",
    kind="query",
    permission=None,  # ISSUING, checked below
    input=DocumentCustomerIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_invoice_customer(ctx: OperationContext, data: DocumentCustomerIn) -> dict:
    """The customer an invoice is made out to; without a card, the one the words name, if any."""
    require_any(ctx, ISSUING)
    return said_customer(ctx, data.customer_id or None, data.customer)


@operation(
    "invoice.quote.customer",
    kind="query",
    permission="invoice.add_quote",
    input=DocumentCustomerIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_quote_customer(ctx: OperationContext, data: DocumentCustomerIn) -> dict:
    """The customer a quote is made out to; an empty card unlinks the one it has, whatever words come beside it."""
    if data.customer_id == "":
        return NOTHING_SAID
    return said_customer(ctx, data.customer_id, data.customer)
