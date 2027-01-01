"""Quotes (INVOICE-F28 to INVOICE-F30): made as a draft with their own number, pending once sent, changed only while a
draft or pending, and accepted or rejected once. The tax goes on top of each price and is closed once per rate, as on a
manual invoice, so that a quote adds up to what its invoice will. A quote spends no number of an invoice series and
VeriFactu never sees it.
"""

import datetime as dt

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.customer.queries.reads import find_customer
from apps.invoice import assistant_cards, events, fiscal
from apps.invoice.line_kinds import QUOTE_FIGURES, LineKind
from apps.invoice.models_quote import Quote, QuoteLine, QuoteSeries
from apps.invoice.queries.document_templates import find_template, new_document
from apps.invoice.queries.manual_figures import item_key
from apps.invoice.queries.quotes import find_quote, live_card, quote_detail
from apps.invoice.schemas.blocks import stored_blocks
from apps.invoice.schemas.quotes import QuoteCreateIn, QuoteDecisionIn, QuoteLineIn, QuoteOut, QuoteUpdateIn
from apps.invoice.services.attempts import quoted_before
from apps.invoice.services.quote_numbering import quote_series_of_year, take_quote_number
from apps.invoice.services.writes import _now, _today, actor
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.jurisdiction import business_tax_kind
from base import operations as base_operations
from base.attempts import attempt_of

#: How long a quote is valid when it does not say (Odoo's default validity, Stripe's default expiry).
VALIDITY = dt.timedelta(days=30)
VALID_UNTIL_BEFORE_DATE = _("The validity cannot be before the quote's date.")
NOT_PENDING_TO_CHANGE = _(
    "This quote can no longer be changed: a quote is changed only while it is a draft or pending."
)
ZERO_FIGURES = dict.fromkeys(QUOTE_FIGURES, 0)
#: What a row of a quote says, with the tax it closes at: the same rows sent again change nothing, unless a surcharge does.
SAID = ("kind", "description", "quantity", "unit_price", "tax_rate", "tax_category_key", "product_id", "service_id", "tax_amount")
NOT_PENDING_TO_ANSWER = _(
    "This quote can no longer be answered: only a draft or pending quote is accepted or rejected. Nothing was changed."
)
NOT_DRAFT = _("This quote is no longer a draft.")
#: A quote is changed and answered until the customer says yes or no: a draft handed over is answered too.
OPEN = (Quote.Status.DRAFT, Quote.Status.PENDING)


def _card(ctx: OperationContext, data):
    if data.customer_id is None and not data.customer:
        return None
    return find_customer(ctx, data.customer_id, data.customer)


def card_name(card) -> str:
    return (card.company_name or card.name) if card is not None else ""


def _in_order(date: dt.date, valid_until: dt.date) -> None:
    if valid_until < date:
        message = str(VALID_UNTIL_BEFORE_DATE)
        raise Conflict(message, code="invoice.quote_valid_until_before_date", fields={"valid_until": message})


def _lines(quote: Quote, rows: list[QuoteLineIn]) -> list[QuoteLine]:
    """The rows of ``quote``'s table with their money, as a manual invoice prices its items: by the rule of their tax
    category on the quote's date, else by the rate typed, and the tax of each key closed once over the sum of its
    items' bases."""
    typed_kind = business_tax_kind()
    items = [_priced(index, row, quote.date, typed_kind) for index, row in enumerate(rows) if row.kind == LineKind.ITEM]
    closed = iter(fiscal.close_manual(items).lines)
    return [
        _row(quote, position, row, next(closed) if row.kind == LineKind.ITEM else None)
        for position, row in enumerate(rows, start=1)
    ]


def _priced(index: int, row: QuoteLineIn, on: dt.date, typed_kind: str) -> fiscal.Line:
    key, category = item_key(row, f"lines.{index}.tax_category_key", on, typed_kind, retypable=True)
    base = round_half_up(row.quantity * row.unit_price)
    return fiscal.Line(key=key, base=base, tax=0, total=base, category=category)


def _row(quote: Quote, position: int, row: QuoteLineIn, line: fiscal.Line | None) -> QuoteLine:
    """A row of ``quote``'s table: an item with its closed money and what it came from, or a section or a note with
    only its text."""
    if line is None:
        return QuoteLine(quote=quote, position=position, kind=row.kind, description=row.description, **ZERO_FIGURES)
    return QuoteLine(
        quote=quote,
        position=position,
        description=row.description,
        quantity=row.quantity,
        unit_price=row.unit_price,
        tax_rate=line.key.rate,
        tax_category_key=line.category,
        product_id=row.product_id,
        service_id=row.service_id,
        base_amount=line.base,
        tax_amount=line.tax,
        total_amount=line.total,
    )


def _write_lines(quote: Quote, lines: list[QuoteLine]) -> None:
    quote.lines.all().delete()
    QuoteLine.objects.bulk_create(lines)
    quote.base_amount = sum(line.base_amount for line in lines)
    quote.tax_amount = sum(line.tax_amount for line in lines)
    quote.total_amount = quote.base_amount + quote.tax_amount


def _same_lines(quote: Quote, lines: list[QuoteLine]) -> bool:
    kept = quote.lines.order_by("position").values_list(*SAID)
    return list(kept) == [tuple(getattr(line, name) for name in SAID) for line in lines]


@operation(
    "invoice.quote.create",
    kind="command",
    permission="invoice.add_quote",
    input=QuoteCreateIn,
    output=QuoteOut,
    ai={
        "check": "invoice.quote.customer",
        "asks": {
            "en": (
                "prepare a quote for Reformas Lema for 20 hours of work at 40 €",
                "prepare an estimate for Bodas Mar: catering for 80 people at 35 € each",
            ),
            "es": (
                "hazle un presupuesto a Reformas Lema por 20 horas de trabajo a 40 €",
                "prepara un presupuesto para Bodas Mar: catering para 80 personas a 35 € cada una",
            ),
        },
        "description": "Make a quote (an estimate, not an invoice): the customer's name or their card, and its rows "
        "in their order: items (description, quantity, unit price WITHOUT tax in cents and the tax %), "
        "sections (a title that groups the items under it and closes with their subtotal) and notes (a line of text). "
        "Optionally its contact person (customer_contact), its free blocks (titled texts and annexes, with the mark "
        "of the place of the lines), notes printed under the totals, a date (today unless said) and valid_until (30 "
        "days after its date unless said). It starts from the template for new documents, or the one template_id "
        "names: its logo and colour, and its free blocks and footer note unless sent. It takes its own number "
        "(PRE-2026-000001), never one of an invoice series, and is born a draft: it becomes pending once sent to the "
        "customer. The server computes the tax, closed once per rate.",
        "risk": "normal",
        "summary": assistant_cards.lines,
    },
)
def create_quote(ctx: OperationContext, data: QuoteCreateIn) -> dict:
    """Make a quote (an estimate, not an invoice) for a customer, by name or customer card. Its rows are items (unit
    price without tax, in cents), sections and notes, and the server computes the tax, closed once per rate. It takes
    its own number (PRE-2026-000001), never one of an invoice series, and is born a draft that becomes pending once
    sent."""
    card = _card(ctx, data)
    date = data.date or _today()
    valid_until = data.valid_until or date + VALIDITY
    _in_order(date, valid_until)
    start = new_document(data.template_id, data.blocks, data.notes)
    series = QuoteSeries.objects.select_for_update().get(pk=quote_series_of_year(date.year, ctx).pk)
    # Looked for with the series held: the same attempt may be saving it at the same time.
    already = quoted_before(data)
    if already is not None:
        return quote_detail(ctx, already)
    sequence, number = take_quote_number(series)
    quote = Quote(
        series=series,
        sequence=sequence,
        number=number,
        date=date,
        valid_until=valid_until,
        customer=card,
        customer_name=data.customer_name or card_name(card),
        customer_contact=data.customer_contact,
        **start,
        currency=base_operations.business_currency(ctx.scope),
        created_by=actor(ctx),
        updated_by=actor(ctx),
        **attempt_of(data),
    )
    quote.base_amount = quote.tax_amount = quote.total_amount = 0
    quote.save(force_insert=True)
    _write_lines(quote, _lines(quote, data.lines))
    quote.save(update_fields=["base_amount", "tax_amount", "total_amount"])
    record_event(ctx, events.QUOTE_CREATED, {"quote_id": str(quote.id), "number": number, "total": quote.total_amount})
    return quote_detail(ctx, quote)


def _wanted_card(ctx: OperationContext, quote: Quote, data: QuoteUpdateIn):
    """The card ``data`` asks for: the quote's own as it is today, none when it unlinks, or the one it names."""
    if data.customer_id is not None and data.customer_id == quote.customer_id:
        return live_card(quote)
    return None if data.customer_id == "" else _card(ctx, data)


def _wanted(ctx: OperationContext, quote: Quote, data: QuoteUpdateIn) -> dict:
    """What ``data`` asks of each field of ``quote``; ``None`` leaves the field as it is. An empty validity is 30
    days after its date, as when it is made."""
    card = _wanted_card(ctx, quote, data)
    return {
        "customer_id": card.id if card is not None else None,
        "customer_name": data.customer_name or card_name(card) or None,
        "date": data.date,
        "valid_until": (data.date or quote.date) + VALIDITY if data.valid_until == "" else data.valid_until,
        "customer_contact": data.customer_contact,
        "notes": data.notes,
        "blocks": stored_blocks(data.blocks) if data.blocks is not None else None,
        "template_id": find_template(data.template_id).id if data.template_id is not None else None,
    }


def _changes(ctx: OperationContext, quote: Quote, data: QuoteUpdateIn) -> list[str]:
    """Apply to ``quote`` what ``data`` changes and name each field that changed; an empty card unlinks it, and
    the quote's own, deleted since, leaves it with the name written."""
    unlinked = data.customer_id == ""
    wanted = _wanted(ctx, quote, data)
    changed = [field for field, value in wanted.items() if value is not None and getattr(quote, field) != value]
    for field in changed:
        setattr(quote, field, wanted[field])
    if unlinked and quote.customer_id is not None:
        quote.customer = None
        changed.insert(0, "customer_id")
    lines = None if data.lines is None else _lines(quote, data.lines)
    if lines is not None and not _same_lines(quote, lines):
        _write_lines(quote, lines)
        changed.append("lines")
    return changed


@operation(
    "invoice.quote.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteUpdateIn,
    output=QuoteOut,
    ai={
        "check": ("invoice.quote.find", "invoice.quote.customer"),
        "asks": {
            "en": (
                "change the validity of quote PRE-2026-000001 to 31 December",
                "add a note to quote PRE-2026-000002: materials not included",
                "put an upkeep section of 10 hours at 45 € in quote PRE-2026-000001",
                "address quote PRE-2026-000002 to the attention of the technical director",
            ),
            "es": (
                "cambia la validez del presupuesto PRE-2026-000001 al 31 de diciembre",
                "pon en el presupuesto PRE-2026-000002 la nota: materiales no incluidos",
                "cambia el presupuesto PRE-2026-000001: añade una sección de mantenimiento con 10 horas a 45 €",
                "pon el presupuesto PRE-2026-000002 a la atención de la directora técnica",
            ),
        },
        "description": "Change a draft or pending quote (by its number): only what is sent changes, the customer, its contact "
        "person (customer_contact), the date, valid_until, the notes, its free blocks (all at once) or all its rows at once, "
        "items, sections and notes in their order (the rows given replace the old ones: to put in a section or an item, read the "
        "quote and give all its rows with the new one in its place); an empty customer_id unlinks its "
        "customer card; another template_id changes only its logo and colour. Its number never changes. An accepted, "
        "rejected or invoiced (also in part) quote is refused.",
        "risk": "normal",
        "summary": assistant_cards.lines,
    },
)
def update_quote(ctx: OperationContext, data: QuoteUpdateIn) -> dict:
    """Change a draft or pending quote, by its id or number, only in what is sent. That is its customer, contact person,
    date, validity, notes, free blocks or all its rows at once: the rows given replace the old ones. Its number never
    changes; an accepted, rejected or invoiced quote is refused."""
    quote = find_quote(data.quote_id, data.number, lock=True)
    if quote.status not in OPEN:
        raise Conflict(str(NOT_PENDING_TO_CHANGE), code="invoice.quote_not_pending")
    changed = _changes(ctx, quote, data)
    _in_order(quote.date, quote.valid_until)
    if changed:
        quote.updated_by = actor(ctx)
        quote.save()
        record_event(
            ctx, events.QUOTE_UPDATED, {"quote_id": str(quote.id), "number": quote.number, "fields": sorted(changed)}
        )
    return quote_detail(ctx, quote)


def _answer(ctx: OperationContext, data: QuoteDecisionIn, status: str, event: str) -> dict:
    quote = find_quote(data.quote_id, data.number, lock=True)
    if quote.status not in OPEN:
        raise Conflict(str(NOT_PENDING_TO_ANSWER), code="invoice.quote_not_pending")
    quote.status, quote.decided_at, quote.decided_by = status, _now(), actor(ctx)
    quote.updated_by = actor(ctx)
    quote.save(update_fields=["status", "decided_at", "decided_by", "updated_by", "updated_at"])
    record_event(ctx, event, {"quote_id": str(quote.id), "number": quote.number})
    return quote_detail(ctx, quote)


@operation(
    "invoice.quote.accept",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteDecisionIn,
    output=QuoteOut,
    ai={
        "check": "invoice.quote.find",
        "asks": {
            "en": (
                "Reformas Lema accepted quote PRE-2026-000001",
                "mark quote PRE-2026-000003 as accepted",
                "Bodas Mar agreed to quote PRE-2026-000005",
            ),
            "es": (
                "Reformas Lema ha aceptado el presupuesto PRE-2026-000001",
                "marca como aceptado el presupuesto PRE-2026-000003",
            ),
        },
        "description": "Mark a draft or pending quote (by its number) as accepted by the customer, also once it has "
        "expired. Only a draft or pending quote can be; nothing else of it changes.",
        "risk": "normal",
    },
)
def accept_quote(ctx: OperationContext, data: QuoteDecisionIn) -> dict:
    """Mark a draft or pending quote, by its id or number, as accepted by the customer, also once it has expired.
    Nothing else of it changes; invoice.quote.convert then invoices it."""
    return _answer(ctx, data, Quote.Status.ACCEPTED, events.QUOTE_ACCEPTED)


@operation(
    "invoice.quote.reject",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteDecisionIn,
    output=QuoteOut,
    ai={
        "check": "invoice.quote.find",
        "asks": {
            "en": (
                "mark quote PRE-2026-000002 as rejected",
                "the customer said no to quote PRE-2026-000004",
                "Bodas Mar turned down quote PRE-2026-000006",
            ),
            "es": (
                "el presupuesto PRE-2026-000002 lo han rechazado",
                "marca como rechazado el presupuesto PRE-2026-000004",
            ),
        },
        "description": "Mark a draft or pending quote (by its number) as rejected by the customer, also once it has "
        "expired. Only a draft or pending quote can be; nothing else of it changes.",
        "risk": "normal",
    },
)
def reject_quote(ctx: OperationContext, data: QuoteDecisionIn) -> dict:
    """Mark a draft or pending quote, by its id or number, as rejected by the customer, also once it has expired.
    Nothing else of it changes."""
    return _answer(ctx, data, Quote.Status.REJECTED, events.QUOTE_REJECTED)


def mark_draft_sent(ctx: OperationContext, quote: Quote) -> bool:
    """A draft becomes pending and tells it; any other quote stays as it is. Whether it was a draft."""
    if quote.status != Quote.Status.DRAFT:
        return False
    quote.status, quote.updated_by = Quote.Status.PENDING, actor(ctx)
    quote.save(update_fields=["status", "updated_by", "updated_at"])
    record_event(ctx, events.QUOTE_SENT, {"quote_id": str(quote.id), "number": quote.number})
    return True


@operation(
    "invoice.quote.mark_sent",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteDecisionIn,
    output=QuoteOut,
    ai={
        "check": "invoice.quote.find",
        "asks": {
            "en": (
                "I already handed quote PRE-2026-000003 to Reformas Lema",
                "mark quote PRE-2026-000003 as sent",
            ),
            "es": (
                "ya le he dado el presupuesto PRE-2026-000003 a Reformas Lema",
                "marca como enviado el presupuesto PRE-2026-000003",
            ),
        },
        "description": "Mark a draft quote as sent: the customer already has it, handed over in person or sent by "
        "other means, and it waits for their answer as pending. Only a draft can be; emailing it marks it sent on its "
        "own. Nothing else of it changes.",
        "risk": "normal",
    },
)
def mark_quote_sent(ctx: OperationContext, data: QuoteDecisionIn) -> dict:
    """Mark a draft quote as sent: the customer already has it, handed over in person or by other means, and it waits
    for their answer as pending. Only a draft can be; emailing it with invoice.quote_email.send marks it sent on its
    own."""
    quote = find_quote(data.quote_id, data.number, lock=True)
    if not mark_draft_sent(ctx, quote):
        raise Conflict(str(NOT_DRAFT), code="invoice.quote_not_draft")
    return quote_detail(ctx, quote)
