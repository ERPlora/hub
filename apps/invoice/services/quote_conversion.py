"""Converting an accepted quote into an invoice (INVOICE-F35). The invoice is issued by ``invoice.invoice.create``, by its
name and in the same transaction, with the quote locked: a refused invoice leaves the quote accepted and spends no
number, and two conversions of one quote wait for each other. The link is kept by the quote, as an issued invoice never
changes."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import get, operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.line_kinds import LINES_MARK, LineKind
from apps.invoice.models_quote import Quote, QuoteLine
from apps.invoice.queries.quotes import find_quote, quote_detail
from apps.invoice.schemas.invoices import InvoiceCreateIn, ManualTermsIn
from apps.invoice.schemas.quotes import QuoteConvertIn, QuoteOut
from apps.invoice.services.writes import actor

ISSUE_BY_HAND = "invoice.invoice.create"
NOT_ACCEPTED = _("Only an accepted quote is turned into an invoice. Nothing was issued.")
BLOCK_NOT_FOUND = _("The quote has no free block %(index)s.")


def _manual_invoice(quote: Quote, data: QuoteConvertIn) -> InvoiceCreateIn:
    """The manual invoice of ``quote``: its customer, contact, rows, notes and free blocks (those ``data`` chooses),
    with the terms ``data`` sends. Without a card it goes to the quote's; an empty one issues it to the customer
    written, without any card."""
    terms = data.model_dump(include=set(ManualTermsIn.model_fields), exclude_unset=True)
    quotes_card = data.customer_id is None and not data.customer
    if quotes_card or data.customer_id == "":
        terms["customer_id"] = quote.customer_id if quotes_card else None
        terms["customer_name"] = data.customer_name or quote.customer_name
    lines = [_invoice_row(line) for line in quote.lines.order_by("position", "id")]
    copied = {"notes": quote.notes, "customer_contact": quote.customer_contact, "blocks": _chosen(quote, data.blocks)}
    return InvoiceCreateIn.model_validate({**terms, **copied, "lines": lines})


def _invoice_row(line: QuoteLine) -> dict:
    if line.kind != LineKind.ITEM:
        return {"kind": line.kind, "description": line.description}
    return {
        "description": line.description,
        "quantity": line.quantity,
        "unit_price": int(line.unit_price),
        "tax_rate": line.tax_rate,
    }


def _chosen(quote: Quote, indexes: list[int] | None) -> list[dict]:
    """The quote's blocks that go to the invoice: all of them, or the mark of the lines and the free blocks at
    ``indexes``."""
    if indexes is None:
        return quote.blocks
    free = {index for index, block in enumerate(quote.blocks) if block["kind"] != LINES_MARK}
    missing = sorted(set(indexes) - free)
    if missing:
        message = str(BLOCK_NOT_FOUND) % {"index": missing[0]}
        raise Conflict(message, code="invoice.quote_block_not_found", fields={"blocks": message})
    return [block for index, block in enumerate(quote.blocks) if index in indexes or block["kind"] == LINES_MARK]


@operation(
    "invoice.quote.convert",
    kind="command",
    permission="invoice.add_quote",
    input=QuoteConvertIn,
    output=QuoteOut,
    ai={
        "asks": {
            "en": (
                "turn quote PRE-2026-000001 into an invoice",
                "Reformas Lema said yes to quote PRE-2026-000003: bill it",
                "invoice quote PRE-2026-000004 without its annex",
            ),
            "es": (
                "convierte en factura el presupuesto PRE-2026-000001",
                "pasa a factura el presupuesto PRE-2026-000003 de Reformas Lema",
                "factura el presupuesto PRE-2026-000004 sin el anexo",
            ),
        },
        "description": "Issue the invoice of an accepted quote (by its number) as a manual invoice with the quote's "
        "customer, «attention of», rows (items, sections and notes), notes and free blocks (blocks chooses which ones "
        "go), and leave the quote invoiced, linked with it. Give only what the invoice needs and "
        "the quote lacks, as invoice.invoice.create takes it: a full invoice (F1) needs the customer's tax details "
        "unless their card has them; the series, issue_date, due_date, payment details and withholding_rate are "
        "optional. Only an accepted quote is converted, once.",
        # It issues an invoice that goes to the tax agency, as issuing one by hand does.
        "risk": "high",
    },
)
def convert_quote(ctx: OperationContext, data: QuoteConvertIn) -> dict:
    quote = find_quote(data.quote_id, data.number, lock=True)
    if quote.status != Quote.Status.ACCEPTED:
        raise Conflict(str(NOT_ACCEPTED), code="invoice.quote_not_accepted")
    invoice = get(ISSUE_BY_HAND)(ctx, _manual_invoice(quote, data))
    quote.status, quote.invoice_id, quote.updated_by = Quote.Status.INVOICED, invoice.id, actor(ctx)
    quote.save(update_fields=["status", "invoice", "updated_by", "updated_at"])
    record_event(
        ctx,
        events.QUOTE_INVOICED,
        {"quote_id": str(quote.id), "number": quote.number, "invoice_id": str(invoice.id), "invoice_number": invoice.number},
    )
    return quote_detail(quote)
