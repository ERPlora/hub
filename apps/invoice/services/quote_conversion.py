"""Converting an accepted quote into an invoice (INVOICE-F35). The invoice is issued by ``invoice.invoice.create``, by its
name and in the same transaction, with the quote locked: a refused invoice leaves the quote accepted and spends no
number, and two conversions of one quote wait for each other. The link is kept by the quote, as an issued invoice never
changes. The invoice takes the quote's rows (items, sections and notes), its «for the attention of», its notes and its blocks, or the
ones chosen."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import get, operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.document_layout import ITEM, LINES
from apps.invoice.models_quote import Quote
from apps.invoice.queries.quotes import find_quote, quote_detail
from apps.invoice.schemas.invoices import InvoiceCreateIn, ManualTermsIn
from apps.invoice.schemas.quotes import QuoteConvertIn, QuoteOut
from apps.invoice.services.writes import actor

ISSUE_BY_HAND = "invoice.invoice.create"
NOT_ACCEPTED = _("Only an accepted quote is turned into an invoice. Nothing was issued.")
NO_SUCH_BLOCK = _("The quote has no block %(position)s. Nothing was issued.")


def _manual_invoice(quote: Quote, data: QuoteConvertIn) -> InvoiceCreateIn:
    """The manual invoice of ``quote``: its customer, rows, attention, notes and blocks, with the terms ``data`` sends. Without a card it
    goes to the quote's; an empty one issues it to the customer written, without any card."""
    terms = data.model_dump(include=set(ManualTermsIn.model_fields), exclude_unset=True)
    quotes_card = data.customer_id is None and not data.customer
    if quotes_card or data.customer_id == "":
        terms["customer_id"] = quote.customer_id if quotes_card else None
        terms["customer_name"] = data.customer_name or quote.customer_name
    lines = [_row(line) for line in quote.lines.order_by("position", "id")]
    layout = {"notes": quote.notes, "attention": quote.attention, "blocks": _chosen(quote.blocks, data.blocks)}
    return InvoiceCreateIn.model_validate({**terms, **layout, "lines": lines})


def _row(line) -> dict:
    if line.kind != ITEM:
        return {"kind": line.kind, "description": line.description}
    return {"description": line.description, "quantity": line.quantity, "unit_price": int(line.unit_price), "tax_rate": line.tax_rate}


def _chosen(blocks: list[dict], positions: list[int] | None) -> list[dict]:
    """The blocks at ``positions`` (all of them when none are given) and where the table goes."""
    if positions is None:
        return blocks
    missing = sorted(set(positions) - set(range(1, len(blocks) + 1)))
    if missing:
        message = str(NO_SUCH_BLOCK) % {"position": missing[0]}
        raise Conflict(message, code="invoice.quote_block_not_found", fields={"blocks": message})
    return [block for position, block in enumerate(blocks, start=1) if position in positions or block["kind"] == LINES]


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
            ),
            "es": (
                "convierte en factura el presupuesto PRE-2026-000001",
                "pasa a factura el presupuesto PRE-2026-000003 de Reformas Lema",
            ),
        },
        "description": "Issue the invoice of an accepted quote (by its number) as a manual invoice with the quote's "
        "customer, lines (its items, sections and notes), attention, notes and blocks, and leave the quote invoiced, "
        "linked with it. Give only what the invoice needs and the quote lacks, as invoice.invoice.create takes it: a full "
        "invoice (F1) needs the customer's tax details unless their card has them; the series, issue_date, due_date, "
        "payment details and withholding_rate are optional, and blocks says which of the quote's blocks go (all unless "
        "said). Only an accepted quote is converted, once.",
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
