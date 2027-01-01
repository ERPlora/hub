"""Converting a quote into an invoice (INVOICE-F35), whole or in parts. The invoice is issued by ``invoice.invoice.create``,
by its name and in the same transaction, with the quote locked: a refused invoice leaves the quote as it was and spends
no number, and two conversions of one quote wait for each other. What the conversion does not say is the quote's; without
rows, what is left to invoice of it (``quote_rows``). Each item that names one of the quote's counts its quantity on it,
and the quote is left partially invoiced while one of its items lacks something, invoiced once none does. The link is
kept by the quote, as an issued invoice never changes, with what the invoice took of each item: rectified whole, the
invoice gives it back, as Odoo and Business Central do with the credit note of an order's invoice."""

from decimal import Decimal

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import get, operation
from live.outbox import record_event

from apps.invoice import events
from apps.invoice.line_kinds import LineKind
from apps.invoice.models import Invoice
from apps.invoice.models_quote import Quote, QuoteLine, QuoteLineInvoicing
from apps.invoice.queries.quotes import find_quote, live_card, quote_detail
from apps.invoice.quote_rows import rows_left
from apps.invoice.schemas.invoices import InvoiceCreateIn, ManualTermsIn
from apps.invoice.schemas.quotes import ConvertLineIn, QuoteConvertIn, QuoteOut
from apps.invoice.services.attempts import issued_before
from apps.invoice.services.quotes import card_name
from apps.invoice.services.writes import actor
from base.attempts import attempt_of

ISSUE_BY_HAND = "invoice.invoice.create"
CONVERTIBLE = (Quote.Status.ACCEPTED, Quote.Status.PARTIALLY_INVOICED)
NOT_ACCEPTED = _("Only an accepted or partially invoiced quote is turned into an invoice. Nothing was issued.")
UNKNOWN_ROW = _("That row is not an item of this quote.")


def _said(sent, kept):
    return kept if sent is None else sent


def _manual_invoice(quote: Quote, data: QuoteConvertIn, rows: list[dict]) -> InvoiceCreateIn:
    """The manual invoice of ``quote`` with ``rows`` and the quote's template: what ``data`` says, else the quote's;
    an empty name was said, and stays empty. Without a card, or with the quote's own, it goes to the one the quote goes
    on with (``live_card``), under that card's name while the quote still names its merged duplicate; an empty one, or a
    card deleted since, issues it to the customer written, without any card."""
    terms = data.model_dump(include=set(ManualTermsIn.model_fields), exclude_unset=True)
    unsaid = data.customer_id is None and not data.customer
    if unsaid or data.customer_id in ("", quote.customer_id):
        card = None if data.customer_id == "" else live_card(quote)
        merged = card is not None and card.id != quote.customer_id
        renamed = merged and quote.customer_name == card_name(quote.customer)
        terms["customer_id"] = card.id if card is not None else None
        terms["customer_name"] = _said(data.customer_name, None if renamed else quote.customer_name)
    blocks = None if data.blocks is None else [block.model_dump() for block in data.blocks]
    said = {
        "notes": _said(data.notes, quote.notes),
        "customer_contact": _said(data.customer_contact, quote.customer_contact),
        "blocks": _said(blocks, quote.blocks),
        "template_id": quote.template_id,
        "lines": [{key: value for key, value in row.items() if key != "quote_position"} for row in rows],
    }
    return InvoiceCreateIn.model_validate({**terms, **said})


def _rows(data: QuoteConvertIn, lines: list[QuoteLine], items: dict) -> list[dict]:
    if data.lines is None:
        return rows_left(lines)
    return [_sent(line, items.get(line.quote_position)) for line in data.lines]


def _sent(line: ConvertLineIn, item: QuoteLine | None) -> dict:
    """A row sent to invoice part of the quote. One that invoices ``item`` takes from it what it does not say of where it
    comes from: its product or its service, and its tax category while it keeps the item's rate, as a rate changed
    counts as typed by hand."""
    row = line.model_dump()
    if item is None:
        return row
    for name in ("product_id", "service_id"):
        if name not in line.model_fields_set:
            row[name] = getattr(item, name)
    if "tax_category_key" not in line.model_fields_set and line.tax_rate == item.tax_rate:
        row["tax_category_key"] = item.tax_category_key
    return row


def _checked(rows: list[dict], items: dict) -> None:
    """Refuses a row that names something other than one of the quote's items, or that is no item itself."""
    for index, row in enumerate(rows):
        named = row.get("quote_position")
        if named is not None and (named not in items or row["kind"] != LineKind.ITEM):
            message = str(UNKNOWN_ROW)
            raise Conflict(message, code="invoice.quote_row_unknown", fields={f"lines.{index}.quote_position": message})


def _count(rows: list[dict], items: dict, invoice_id) -> None:
    """Adds to each item of the quote what ``rows`` invoice of it, and keeps what this invoice took of each."""
    took: dict[int, Decimal] = {}
    for row in rows:
        if row.get("quote_position") is not None:
            took[row["quote_position"]] = took.get(row["quote_position"], 0) + row["quantity"]
    for position, quantity in took.items():
        items[position].invoiced_quantity += quantity
    QuoteLine.objects.bulk_update(items.values(), ["invoiced_quantity"])
    QuoteLineInvoicing.objects.bulk_create(
        QuoteLineInvoicing(line=items[position], invoice_id=invoice_id, quantity=quantity)
        for position, quantity in took.items()
    )


def _settle(ctx: OperationContext, quote: Quote, items) -> None:
    """Partially invoiced while one of its items lacks something, invoiced once none does, and accepted again once none
    of its invoices is in force: each cancelled, or a ticket whose full invoice is."""
    in_force = quote.invoices.exclude(status=Invoice.Status.CANCELLED).exclude(
        substitutions__status=Invoice.Status.CANCELLED
    )
    if not in_force.exists():
        quote.status = Quote.Status.ACCEPTED
    elif any(line.invoiced_quantity < line.quantity for line in items):
        quote.status = Quote.Status.PARTIALLY_INVOICED
    else:
        quote.status = Quote.Status.INVOICED
    quote.updated_by = actor(ctx)
    quote.save(update_fields=["status", "updated_by", "updated_at"])


def lock_quotes_of(invoice: Invoice) -> list[Quote]:
    """The quotes ``invoice`` (or the ticket it replaced as a full invoice) took from, locked before anything is
    issued: a conversion locks its quote before the VeriFactu chain, and a rectification must take them in the same
    order or the two wait for each other's locks."""
    taken_by = invoice.substitutes_id or invoice.id
    return list(Quote.objects.select_for_update().filter(invoices=taken_by))


def give_back(ctx: OperationContext, rectified: Invoice, quotes: list[Quote]) -> None:
    """``rectified`` is cancelled: what it took of each item of its ``quotes``, locked before the rectification was
    issued, is left to invoice again, and each quote is settled as a conversion settles it."""
    taken_by = rectified.substitutes_id or rectified.id
    taken = dict(QuoteLineInvoicing.objects.filter(invoice_id=taken_by).values_list("line_id", "quantity"))
    for quote in quotes:
        items = list(quote.lines.filter(kind=LineKind.ITEM))
        for line in items:
            line.invoiced_quantity -= taken.get(line.id, 0)
        QuoteLine.objects.bulk_update(items, ["invoiced_quantity"])
        _settle(ctx, quote, items)


@operation(
    "invoice.quote.convert",
    kind="command",
    permission="invoice.add_quote",
    input=QuoteConvertIn,
    output=QuoteOut,
    ai={
        "check": ("invoice.quote.find", "invoice.invoice.customer"),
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
        "description": "Issue an invoice of an accepted or partially invoiced quote (by its number) as a manual invoice "
        "with the quote's customer, contact person, notes and free blocks (blocks says which ones it carries) and what is "
        "left to invoice of it: each item with the quantity not invoiced yet, its sections and their notes. To invoice "
        "only part of it, give lines: the rows of the invoice, each item that invoices one of the quote's with its "
        "quote_position and the quantity invoiced now. The quote is left partially_invoiced while some item lacks "
        "something, else invoiced. Give only what the invoice needs and the quote lacks, as invoice.invoice.create takes "
        "it: a full invoice (F1) needs the customer's tax details unless their card has them; the series, issue_date, "
        "due_date, payment details and withholding_rate are optional.",
        # It issues an invoice that goes to the tax agency, as issuing one by hand does.
        "risk": "high",
    },
)
def convert_quote(ctx: OperationContext, data: QuoteConvertIn) -> dict:
    """Issue a manual invoice of an accepted or partially invoiced quote, by its id or number, with what is left to
    invoice of it. It takes the quote's customer, contact person, notes and free blocks. Give lines to invoice only
    part: the quote stays partially_invoiced while something is left, else invoiced. Send only what the invoice needs
    and the quote lacks, as invoice.invoice.create takes it."""
    quote = find_quote(data.quote_id, data.number, lock=True)
    if issued_before(data) is not None:
        return quote_detail(ctx, quote)
    if quote.status not in CONVERTIBLE:
        raise Conflict(str(NOT_ACCEPTED), code="invoice.quote_not_accepted")
    lines = list(quote.lines.order_by("position", "id"))
    items = {line.position: line for line in lines if line.kind == LineKind.ITEM}
    rows = _rows(data, lines, items)
    _checked(rows, items)
    invoice = get(ISSUE_BY_HAND)(ctx, _manual_invoice(quote, data, rows))
    Invoice.objects.filter(pk=invoice.id).update(**attempt_of(data))
    _count(rows, items, invoice.id)
    quote.invoices.add(invoice.id)
    _settle(ctx, quote, items.values())
    record_event(
        ctx,
        events.QUOTE_INVOICED,
        {"quote_id": str(quote.id), "number": quote.number, "invoice_id": str(invoice.id), "invoice_number": invoice.number},
    )
    return quote_detail(ctx, quote)
