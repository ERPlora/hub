"""Quotes (INVOICE-F28 to INVOICE-F30): made with their own number, changed only while pending, and accepted or rejected
once. The tax goes on top of each price and is closed once per rate, as on a manual invoice, so that a quote adds up
to what its invoice will. A quote spends no number of an invoice series and VeriFactu never sees it.
"""

import datetime as dt

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation
from live.outbox import record_event

from apps.customer.queries.reads import find_customer
from apps.invoice import assistant_cards, events, fiscal
from apps.invoice.document_layout import ITEM, in_place
from apps.invoice.models_quote import Quote, QuoteLine
from apps.invoice.queries.quotes import find_quote, quote_detail
from apps.invoice.schemas.quotes import QuoteCreateIn, QuoteDecisionIn, QuoteLineIn, QuoteOut, QuoteUpdateIn
from apps.invoice.services.issuing import GENERAL_REGIME
from apps.invoice.services.quote_numbering import quote_series_of_year, take_quote_number
from apps.invoice.services.writes import _now, _today, actor
from apps.tax.queries.calculation import round_half_up
from apps.tax.queries.jurisdiction import business_tax_kind
from base import operations as base_operations

#: How long a quote is valid when it does not say (Odoo's default validity, Stripe's default expiry).
VALIDITY = dt.timedelta(days=30)
VALID_UNTIL_BEFORE_DATE = _("The validity cannot be before the quote's date.")
NOT_PENDING_TO_CHANGE = _("This quote can no longer be changed: a quote is changed only while it is pending.")
NOT_PENDING_TO_ANSWER = _(
    "This quote is no longer pending: only a pending quote is accepted or rejected. Nothing was changed."
)


def _card(ctx: OperationContext, data):
    if data.customer_id is None and not data.customer:
        return None
    return find_customer(ctx, data.customer_id, data.customer)


def _card_name(card) -> str:
    return (card.company_name or card.name) if card is not None else ""


def _in_order(date: dt.date, valid_until: dt.date) -> None:
    if valid_until < date:
        message = str(VALID_UNTIL_BEFORE_DATE)
        raise Conflict(message, code="invoice.quote_valid_until_before_date", fields={"valid_until": message})


def _rows(sent: list[QuoteLineIn]) -> list[dict]:
    """The rows of a quote in their order: each item with its money, the tax of each rate closed once over the sum of its
    bases; each section or note with only its text."""
    kind = business_tax_kind()
    items = [row for row in sent if row.kind == ITEM]
    lines = []
    for item in items:
        key = fiscal.FiscalKey(tax=kind, regime=GENERAL_REGIME, cls=fiscal.SUBJECT, exempt_reason="", rate=item.tax_rate)
        base = round_half_up(item.quantity * item.unit_price)
        lines.append(fiscal.Line(key=key, base=base, tax=0, total=base))
    closed = fiscal.close_manual(lines)
    figures = (
        {
            "description": item.description,
            "quantity": item.quantity,
            "unit_price": item.unit_price,
            "tax_rate": item.tax_rate,
            "base_amount": line.base,
            "tax_amount": line.tax,
            "total_amount": line.total,
        }
        for item, line in zip(items, closed.lines, strict=True)
    )
    return in_place(sent, figures)


def _write_lines(quote: Quote, rows: list[dict]) -> None:
    """The rows of ``quote`` and its money, which is its items'."""
    quote.lines.all().delete()
    QuoteLine.objects.bulk_create(
        QuoteLine(quote=quote, position=position, **row) for position, row in enumerate(rows, start=1)
    )
    quote.base_amount = sum(row["base_amount"] for row in rows)
    quote.tax_amount = sum(row["tax_amount"] for row in rows)
    quote.total_amount = quote.base_amount + quote.tax_amount


#: What makes two rows the same row.
ROW = ("kind", "description", "quantity", "unit_price", "tax_rate")


def _same_lines(quote: Quote, rows: list[dict]) -> bool:
    kept = list(quote.lines.order_by("position").values_list(*ROW))
    return kept == [tuple(row[name] for name in ROW) for row in rows]


@operation(
    "invoice.quote.create",
    kind="command",
    permission="invoice.add_quote",
    input=QuoteCreateIn,
    output=QuoteOut,
    ai={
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
        "description": "Make a quote (an estimate, not an invoice): the customer's name or their card, and its lines "
        "(description, quantity, unit price WITHOUT tax in cents and the tax %), with notes, a date (today unless "
        "said) and valid_until (30 days after its date unless said). Lines are items or, among them, sections (a title "
        "that groups the items below it and closes with their subtotal) and notes (a line of text), which carry only "
        "their description. Free texts with a title and annexes go in blocks, and the person it is for in attention. "
        "It takes its own number (PRE-2026-000001), never one of an invoice series, and stays pending until it is "
        "accepted or rejected. The server computes the tax, closed once per rate, over its items.",
        "risk": "normal",
        "summary": assistant_cards.lines,
    },
)
def create_quote(ctx: OperationContext, data: QuoteCreateIn) -> dict:
    card = _card(ctx, data)
    date = data.date or _today()
    valid_until = data.valid_until or date + VALIDITY
    _in_order(date, valid_until)
    series = quote_series_of_year(date.year, ctx)
    sequence, number = take_quote_number(series)
    quote = Quote(
        series=series,
        sequence=sequence,
        number=number,
        date=date,
        valid_until=valid_until,
        customer=card,
        customer_name=data.customer_name or _card_name(card),
        notes=data.notes,
        blocks=[block.model_dump() for block in data.blocks],
        attention=data.attention,
        currency=base_operations.business_currency(ctx.scope),
        created_by=actor(ctx),
        updated_by=actor(ctx),
    )
    quote.base_amount = quote.tax_amount = quote.total_amount = 0
    quote.save(force_insert=True)
    _write_lines(quote, _rows(data.lines))
    quote.save(update_fields=["base_amount", "tax_amount", "total_amount"])
    record_event(ctx, events.QUOTE_CREATED, {"quote_id": str(quote.id), "number": number, "total": quote.total_amount})
    return quote_detail(quote)


def _changes(ctx: OperationContext, quote: Quote, data: QuoteUpdateIn) -> list[str]:
    """Apply to ``quote`` what ``data`` changes and name each field that changed; an empty card unlinks it."""
    unlinked = data.customer_id == ""
    card = None if unlinked else _card(ctx, data)
    wanted = {
        "customer_id": card.id if card is not None else None,
        "customer_name": data.customer_name or _card_name(card) or None,
        "date": data.date,
        "valid_until": data.valid_until,
        "notes": data.notes,
        "attention": data.attention,
        "blocks": None if data.blocks is None else [block.model_dump() for block in data.blocks],
    }
    changed = [field for field, value in wanted.items() if value is not None and getattr(quote, field) != value]
    for field in changed:
        setattr(quote, field, wanted[field])
    if unlinked and quote.customer_id is not None:
        quote.customer = None
        changed.insert(0, "customer_id")
    rows = None if data.lines is None else _rows(data.lines)
    if rows is not None and not _same_lines(quote, rows):
        _write_lines(quote, rows)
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
        "asks": {
            "en": (
                "change the validity of quote PRE-2026-000001 to 31 December",
                "add a note to quote PRE-2026-000002: materials not included",
                "add a maintenance section with 10 hours at 45 € to quote PRE-2026-000001",
                "quote PRE-2026-000002 goes to the attention of the technical director",
            ),
            "es": (
                "cambia la validez del presupuesto PRE-2026-000001 al 31 de diciembre",
                "pon en el presupuesto PRE-2026-000002 la nota: materiales no incluidos",
                "cambia el presupuesto PRE-2026-000001: añade una sección de mantenimiento con 10 horas a 45 €",
                "pon el presupuesto PRE-2026-000002 a la atención de la directora técnica",
            ),
        },
        "description": "Change a pending quote (by its number): only what is sent changes, the customer, the date, "
        "valid_until, the notes, the person it is for the attention of, all its blocks at once, or all its lines at "
        "once: the lines sent replace the old ones, so to add a section, a note or an item send every line with the new "
        "ones in their place. Lines are items or, among them, sections (a title that groups the items below it and "
        "closes with their subtotal) and notes (a line of text), which carry only their description. An empty "
        "customer_id unlinks its customer card. Its number never changes. An accepted, rejected or invoiced quote is "
        "refused.",
        "risk": "normal",
        "summary": assistant_cards.lines,
    },
)
def update_quote(ctx: OperationContext, data: QuoteUpdateIn) -> dict:
    quote = find_quote(data.quote_id, data.number, lock=True)
    if quote.status != Quote.Status.PENDING:
        raise Conflict(str(NOT_PENDING_TO_CHANGE), code="invoice.quote_not_pending")
    changed = _changes(ctx, quote, data)
    _in_order(quote.date, quote.valid_until)
    if changed:
        quote.updated_by = actor(ctx)
        quote.save()
        record_event(
            ctx, events.QUOTE_UPDATED, {"quote_id": str(quote.id), "number": quote.number, "fields": sorted(changed)}
        )
    return quote_detail(quote)


def _answer(ctx: OperationContext, data: QuoteDecisionIn, status: str, event: str) -> dict:
    quote = find_quote(data.quote_id, data.number, lock=True)
    if quote.status != Quote.Status.PENDING:
        raise Conflict(str(NOT_PENDING_TO_ANSWER), code="invoice.quote_not_pending")
    quote.status, quote.decided_at, quote.decided_by = status, _now(), actor(ctx)
    quote.updated_by = actor(ctx)
    quote.save(update_fields=["status", "decided_at", "decided_by", "updated_by", "updated_at"])
    record_event(ctx, event, {"quote_id": str(quote.id), "number": quote.number})
    return quote_detail(quote)


@operation(
    "invoice.quote.accept",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteDecisionIn,
    output=QuoteOut,
    ai={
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
        "description": "Mark a pending quote (by its number) as accepted by the customer, also once it has expired. "
        "Only a pending quote can be; nothing else of it changes.",
        "risk": "normal",
    },
)
def accept_quote(ctx: OperationContext, data: QuoteDecisionIn) -> dict:
    return _answer(ctx, data, Quote.Status.ACCEPTED, events.QUOTE_ACCEPTED)


@operation(
    "invoice.quote.reject",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="invoice.add_quote",
    input=QuoteDecisionIn,
    output=QuoteOut,
    ai={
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
        "description": "Mark a pending quote (by its number) as rejected by the customer, also once it has expired. "
        "Only a pending quote can be; nothing else of it changes.",
        "risk": "normal",
    },
)
def reject_quote(ctx: OperationContext, data: QuoteDecisionIn) -> dict:
    return _answer(ctx, data, Quote.Status.REJECTED, events.QUOTE_REJECTED)
