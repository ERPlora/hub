"""The page of an invoice and of a quote that their screen shows (INVOICE-F17, INVOICE-F31): the very A4 their PDF is
printed from, framed by the screen from a route of its own. Not assistant tools: the assistant reads
``invoice.invoice.document`` and the PDFs."""

from live.context import OperationContext
from live.operations import operation

from apps.invoice.queries.documents import invoice_page
from apps.invoice.queries.quote_documents import quote_page
from apps.invoice.queries.quotes import find_quote
from apps.invoice.queries.rows import find_invoice
from apps.invoice.schemas.invoices import DocumentIn
from apps.invoice.schemas.pdf import DocumentPageOut
from apps.invoice.schemas.quotes import QuoteRefIn


@operation(
    "invoice.invoice.page",
    kind="query",
    permission="invoice.view_invoice",
    input=DocumentIn,
    output=DocumentPageOut,
    expose_api=True,
    not_for_models="system",
)
def page_of_invoice(ctx: OperationContext, params: DocumentIn) -> dict:
    """The A4 page of an invoice, by its id or number, as HTML for its screen to frame: the very page its PDF is printed
    from. duplicate marks it as a copy; invoice.invoice.document gives it as a whole HTML page in the reader's
    language."""
    invoice = find_invoice(ctx, params.invoice_id, params.number)
    return {"html": invoice_page(ctx, invoice, duplicate=params.duplicate)}


@operation(
    "invoice.quote.page",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteRefIn,
    output=DocumentPageOut,
    expose_api=True,
    not_for_models="system",
)
def page_of_quote(ctx: OperationContext, params: QuoteRefIn) -> dict:
    """The A4 page of a quote, by its id or number, as HTML for its screen to frame: the very page its PDF is printed
    from."""
    return {"html": quote_page(ctx, find_quote(params.quote_id, params.number))}
