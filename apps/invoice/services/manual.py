"""Manual invoices (INVOICE-F03): issued by hand, today or on an earlier day the series still takes, with the VAT
computed by the server and closed once per rate.
"""

import datetime as dt
from decimal import Decimal

from live.context import OperationContext
from live.operations import operation

from apps.invoice import assistant_cards, fiscal
from apps.invoice.line_kinds import INVOICE_FIGURES, LineKind
from apps.invoice.models import Invoice, InvoiceSeries
from apps.invoice.queries.document_templates import new_document
from apps.invoice.queries.manual_figures import (
    closed_items,
    issuable,
    issue_date_of,
    named_series,
    refuse_before_last,
    withholding_allowed,
    within_ticket_limit,
)
from apps.invoice.schemas.invoices import InvoiceCreateIn, InvoiceOut, ManualLineIn
from apps.invoice.services.attempts import issued_before
from apps.invoice.services.issuer import _configured_issuer, _issuer_copy
from apps.invoice.services.issuing import _issue, _line_values
from apps.invoice.services.numbering import series_of_year
from apps.invoice.services.payment_details import payment_of
from apps.invoice.services.recipient import _chosen_card, _recipient
from apps.invoice.services.writes import _detail, _today
from apps.invoice.withholding import columns
from base import operations as base_operations
from base.attempts import attempt_of

DESCRIPTION_MAX_LENGTH = 500
ZERO_FIGURES = dict.fromkeys(INVOICE_FIGURES, 0)


def _manual_series(data: InvoiceCreateIn, year: int, ctx: OperationContext) -> InvoiceSeries:
    """The series it is numbered in, opened for ``year`` on its first invoice."""
    code, series = named_series(data, year, ctx)
    series = series or series_of_year(code, year, ctx)
    issuable(series)
    return series


def _follows_the_last(series: InvoiceSeries, issue_date: dt.date) -> None:
    """Its date goes after the last one of its series. The series row stays locked until the number is taken, so an
    invoice being issued meanwhile counts."""
    InvoiceSeries.objects.select_for_update().get(pk=series.pk)
    refuse_before_last(series, issue_date)


@operation(
    "invoice.invoice.create",
    kind="command",
    permission="invoice.add_invoice",
    input=InvoiceCreateIn,
    output=InvoiceOut,
    ai={
        "check": "invoice.invoice.customer",
        "asks": {
            "en": (
                "make an invoice for Carpintería Lema for two hours of work at 50 €",
                "issue an invoice by hand to Fontanería Ortega",
                "make an invoice for Carpintería Lema dated yesterday, due in 30 days",
                "make an invoice for Carpintería Lema with 15% withholding",
                "make an invoice for Carpintería Lema with an assembly section of 4 hours at 45 €",
            ),
            "es": (
                "hazle una factura a Carpintería Lema por dos horas de trabajo a 50 €",
                "emite a mano una factura para Fontanería Ortega",
                "hazle una factura a Carpintería Lema con fecha de ayer y vencimiento a 30 días",
                "hazle una factura a Carpintería Lema con retención del 15",
                "hazle una factura a Carpintería Lema con una sección de montaje de 4 horas a 45 €",
            ),
        },
        "description": "Issue an invoice by hand, numbered in its series (an invoice F1 needs the "
        "customer's name, tax ID and address; a ticket series issues a simplified F2). It is dated today unless "
        "issue_date says an earlier day, and it has no due date unless due_date says one, nor IRPF withholding unless "
        "withholding_rate does (15, 7, 1 or 19). Its rows, in their order: items (description, "
        "quantity, unit price WITHOUT VAT in cents, and its VAT % or its tax category), sections (a title that groups "
        "the items under it) and notes (a line of text); sections and notes carry no amount and nothing of them goes "
        "to the tax agency. Optionally its contact person (customer_contact) and its free blocks (titled texts and "
        "annexes). It starts from the template for new documents, or the one template_id names: its logo and colour, "
        "and its free blocks and footer note unless sent. The server computes the VAT, closed once per rate. An issued "
        "invoice is never edited: it is corrected with a rectifying invoice.",
        "risk": "high",
        "summary": assistant_cards.lines,
        # Its card says the invoice it issues before the yes: an issued invoice is never edited.
        "preview": {
            "operation": "invoice.invoice.create_preview",
            "fields": [
                "next_number",
                "issue_date",
                "base_amount",
                "tax_amount",
                "total_amount",
                "withholding_amount",
                "payable_amount",
            ],
        },
    },
)
def create(ctx: OperationContext, data: InvoiceCreateIn) -> dict:
    """Issue an invoice by hand, numbered in its series. A full invoice (F1) needs the customer's name, tax ID and
    address; a ticket series issues a simplified one (F2). Its rows are items (unit price without VAT, in cents),
    sections and notes, and the server computes the VAT, closed once per rate. It is dated today unless issue_date says
    an earlier day; once issued it is never edited, only corrected with a rectifying invoice."""
    already = issued_before(data)
    if already is not None:
        return _detail(ctx, already)
    card = _chosen_card(ctx, data)
    issuer = _configured_issuer()
    start = new_document(data.template_id, data.blocks, data.notes)
    issue_date = issue_date_of(data, _today())
    series = _manual_series(data, issue_date.year, ctx)
    _follows_the_last(series, issue_date)
    # The same attempt may have issued it while this one waited for its series.
    already = issued_before(data)
    if already is not None:
        return _detail(ctx, already)
    recipient = _recipient(ctx, data, full=series.invoice_type == "F1", card=card)
    closed = closed_items(data.lines, issue_date)
    within_ticket_limit(series, closed.total)
    withholding_allowed(series, data)
    invoice = _issue(
        ctx,
        series=series,
        invoice_type=series.invoice_type,
        entries=closed.entries,
        lines=_rows(data.lines, closed.lines),
        tolerance=closed.tolerance,
        recipient=recipient,
        issuer=_issuer_copy(issuer),
        issue_date=issue_date,
        operation_date=issue_date,
        due_date=data.due_date,
        **payment_of(data, issuer),
        **columns(closed.base, data.withholding_rate),
        source_type=Invoice.Source.MANUAL,
        currency=base_operations.business_currency(ctx.scope),
        customer_contact=data.customer_contact,
        **start,
        **attempt_of(data),
        description=_operation_text(row.description for row in data.lines if row.kind == LineKind.ITEM),
    )
    return _detail(ctx, invoice)


def _rows(rows: list[ManualLineIn], closed: list[fiscal.Line]) -> list[dict]:
    """The rows of the invoice in their order: each item with its closed money, each section or note with its text."""
    priced = iter(closed)
    return [_item_values(row, next(priced)) if row.kind == LineKind.ITEM else _text_values(row) for row in rows]


def _item_values(row: ManualLineIn, line: fiscal.Line) -> dict:
    return _line_values(
        line,
        description=row.description,
        quantity=row.quantity,
        unit=row.unit,
        unit_price=Decimal(row.unit_price),
        tax_category_key=line.category,
        product_id=row.product_id,
        service_id=row.service_id,
    )


def _text_values(row: ManualLineIn) -> dict:
    return {"kind": row.kind, "description": row.description, "tax_category_key": "", **ZERO_FIGURES}


def _operation_text(parts) -> str:
    """VeriFactu's DescripcionOperacion of a manual invoice: its concepts, at most 500 characters."""
    return ", ".join(parts)[:DESCRIPTION_MAX_LENGTH]
