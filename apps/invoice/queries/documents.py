"""The printable document: the A4 page of an invoice (``templates/invoice/invoice.html``) in the reader's language, and
the VeriFactu QR it carries. The page only paints what it is given, so a quote prints on it too
(``queries/quote_documents.py``)."""

from dataclasses import replace
from decimal import Decimal
from functools import partial

from babel.numbers import format_percent
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.formats import date_format
from django.utils.translation import gettext, pgettext, pgettext_lazy
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import AppInactive, Conflict, OperationError
from live.operations import UnknownOperation
from live.operations import get as get_operation

from apps.invoice.document_issuer import document_issuer
from apps.invoice.models import Invoice
from apps.invoice.payment_details import printed_iban
from apps.invoice.platform import printed_line_text
from apps.invoice.queries.document_look import document_look
from apps.invoice.queries.printed_rows import printed_blocks, printed_rows
from apps.invoice.returned_text import printed_returned_text
from apps.invoice.queries.rows import _loaded
from base.business import country_name, money_text, per_unit_price, quantity_with_unit

#: VeriFactu's record of an invoice, asked by name: Invoicing never imports it.
VERIFACTU_BY_INVOICE = "verifactu.record.by_invoice"
#: Whoever may see an invoice gets its QR with it, as its paper carries it.
QR_PERMISSION = "verifactu.view_record"
RECORD_UNREADABLE = _("Its VeriFactu record could not be read, and an invoice never prints without its QR.")

# Texts of the printed document (and its titles), in the reader's language.
DOC_INVOICE = _("Invoice")
DOC_SIMPLIFIED = _("Simplified invoice")
DOC_RECTIFYING = _("Rectifying invoice")
DOC_COPY = _("Copy")
TAX_VAT = _("VAT")
TAX_SURCHARGE = _("Equivalence surcharge")
# «Exento» and «No sujeto», as the invoice's screen says them, not taxes' «Exenta» and «No sujeta».
TAX_EXEMPT = pgettext_lazy("invoice", "Exempt")
TAX_EXEMPT_CAUSE = _("Exempt (%(cause)s)")
TAX_NOT_SUBJECT = pgettext_lazy("invoice", "Not subject")
TAX_REVERSE_CHARGE = _("Reverse charge")
WITHHOLDING = pgettext_lazy("invoice", "IRPF withholding %(rate)s")
RECTIFIES_NOTE = _("Rectifies invoice %(number)s. Reason: %(reason)s")
RECTIFIES_NOTE_NO_REASON = _("Rectifies invoice %(number)s.")
BILL_TO = _("Bill to")


def short_date(day) -> str:
    return date_format(day, "SHORT_DATE_FORMAT")


def payment_facts(invoice: Invoice) -> list[tuple[str, str]]:
    """What a document and its email say of how it is paid, as ``(label, value)``, in the active language."""
    facts = []
    if invoice.due_date:
        facts.append((pgettext("invoice", "Due date"), short_date(invoice.due_date)))
    if invoice.payment_method:
        facts.append((pgettext("invoice", "Payment method"), invoice.payment_method))
    if iban := printed_iban(invoice.payment_iban):
        facts.append((gettext("IBAN"), iban))
    return facts


def _facts(invoice: Invoice) -> list[tuple[str, str]]:
    facts = [(gettext("Date"), short_date(invoice.issue_date))]
    if invoice.operation_date != invoice.issue_date:
        facts.append((gettext("Operation date"), short_date(invoice.operation_date)))
    return facts + payment_facts(invoice)


def _country_line(invoice: Invoice, language: str) -> str:
    """The customer's country by its name in ``language``; nothing at home, nor when the address already ends in it, as
    the one a customer's card fills in does."""
    country = country_name(invoice.customer_country, language)
    ending = invoice.customer_address.rpartition(",")[2].strip()
    return "" if ending == country else country


def _bill_to(invoice: Invoice, language: str) -> dict | None:
    if not (invoice.customer_name or invoice.customer_tax_id):
        return None
    return {
        "label": gettext(BILL_TO),
        "name": invoice.customer_name,
        "address": invoice.customer_address,
        "country": _country_line(invoice, language),
        "tax_id": invoice.customer_tax_id,
        "contact": invoice.customer_contact,
    }


def _money(cents: int | Decimal, currency: str, language: str) -> str:
    """Minor units of ``currency`` (12100 is 121.00 €, and ¥12,100: the yen has no cents); a unit price keeps the two
    more decimals the price without VAT may have (0.8264 €)."""
    return money_text(cents, currency, language=language)


def percent(rate, language: str) -> str:
    return format_percent(
        Decimal(str(rate)) / 100, locale=language, decimal_quantization=False
    )


def _tax_label(item: dict, language: str) -> list[tuple[str, int, int]]:
    """The printed rows of a breakdown entry: ``(label, base, amount)``; a surcharge is its own row."""
    qualification = item["qualification"]
    if qualification == "exempt":
        cause = item.get("exempt_reason", "")
        label = (
            gettext(TAX_EXEMPT_CAUSE) % {"cause": cause}
            if cause
            else str(TAX_EXEMPT)
        )
    elif qualification in ("not_subject", "not_subject_location"):
        label = str(TAX_NOT_SUBJECT)
    elif qualification == "subject_reverse":
        label = gettext(TAX_REVERSE_CHARGE)
    else:
        name = gettext(TAX_VAT) if item["tax"] == "vat" else item["tax"].upper()
        label = f"{name} {percent(item['rate'], language)}"
    rows = [(label, item["base"], item["quota"])]
    if Decimal(str(item.get("surcharge_rate", "0"))):
        rows.append(
            (
                f"{gettext(TAX_SURCHARGE)} {percent(item['surcharge_rate'], language)}",
                item["base"],
                item["surcharge_quota"],
            )
        )
    return rows


def _withholding(invoice: Invoice, language: str) -> dict | None:
    """What an invoice prints after its total: what is withheld of it and what is left to collect."""
    if invoice.withholding_rate is None:
        return None
    return {
        "label": WITHHOLDING % {"rate": percent(invoice.withholding_rate, language)},
        "amount": _money(-invoice.withholding_amount, invoice.currency, language),
        "payable": _money(invoice.payable_amount, invoice.currency, language),
    }


def document_title(invoice: Invoice) -> str:
    """What a document calls itself, in the active language."""
    if invoice.is_rectification:
        return str(DOC_RECTIFYING)
    return str(DOC_SIMPLIFIED if invoice.invoice_type == "F2" else DOC_INVOICE)


def document_note(invoice: Invoice) -> str:
    """The note of a document in the reader's language: a rectifying one names the invoice it rectifies
    and its reason (composed here: the database keeps no sentence); any other, its own notes."""
    if invoice.rectifies_id:
        reason = invoice.description.strip()
        number = invoice.rectifies.number
        if reason:
            return gettext(RECTIFIES_NOTE) % {"number": number, "reason": reason}
        return gettext(RECTIFIES_NOTE_NO_REASON) % {"number": number}
    return invoice.notes


def qr_of(ctx: OperationContext, invoice: Invoice) -> dict | None:
    """VeriFactu's QR of ``invoice`` (``{"url", "svg"}``): none without VeriFactu or without a record (the page goes
    without it, as on screen). A record that cannot be read refuses the page: never one without its QR (VERIFACTU-F19)."""
    try:
        op = get_operation(VERIFACTU_BY_INVOICE)
    except UnknownOperation:
        return None
    try:
        record = op(ctx, op.input.model_validate({"invoice_id": str(invoice.id)})).record
    except AppInactive:
        return None
    except OperationError as refused:
        with translation.override(ctx.language):
            raise Conflict(str(RECORD_UNREADABLE), code="invoice.record_unreadable") from refused
    return {"url": record.qr_url, "svg": record.qr_svg} if record is not None else None


def _printed_description(invoice: Invoice, language: str, description: str) -> str:
    """A line's text as the page writes it in ``language``: what a refund gave back and the prices and dates of
    ERPlora's invoices are kept as numbers are stored, and written here as ``language`` does."""
    if invoice.platform_ref is not None:
        return printed_line_text(description, language)
    if invoice.source_type == Invoice.Source.REFUND:
        return printed_returned_text(description, language)
    return description


def _item(invoice: Invoice, language: str, line) -> dict:
    money = partial(_money, currency=invoice.currency, language=language)
    return {
        "description": _printed_description(invoice, language, line.description),
        "quantity": quantity_with_unit(line.quantity, line.unit, language=language),
        "unit_price": per_unit_price(money(line.unit_price), 1, line.unit, language=language),
        "discount": money(line.discount_amount) if line.discount_amount else "",
        "tax_rate": percent(line.tax_rate, language),
        "amount": money(line.base_amount),
    }


def render_document(invoice: Invoice, *, duplicate: bool = False, qr: dict | None = None) -> str:
    """The A4 document of an invoice, in the active language (``templates/invoice/invoice.html``); with ``qr``
    (``{"url", "svg"}``), VeriFactu's QR on top, as the AEAT asks (Orden HAC/1177/2024, art. 21)."""
    invoice = _loaded(invoice)
    language = translation.get_language() or "en"
    money = lambda cents: _money(cents, invoice.currency, language)  # noqa: E731
    lines = list(invoice.lines.all())
    discounted = any(line.discount_amount for line in lines)
    context = {
        "number": invoice.number,
        "kind": invoice.invoice_type,
        "issuer": {
            "name": invoice.issuer_name,
            "address": invoice.issuer_address,
            "vat_number": document_issuer(invoice)["issuer_vat_number"],
        },
        "party": _bill_to(invoice, language),
        "facts": _facts(invoice),
        "language": language,
        "title": document_title(invoice),
        "duplicate": duplicate,
        "copy_label": DOC_COPY,
        # RD 1619/2012 art. 6.1.f: the unit price without VAT and the discount apart, the amount its base.
        "discounted": discounted,
        "columns": 6 if discounted else 5,
        "lines": printed_rows(lines, partial(_item, invoice, language), money),
        **printed_blocks(invoice.blocks),
        "taxes": [
            {"label": label, "base": money(base), "amount": money(amount)}
            for item in invoice.tax_breakdown
            for label, base, amount in _tax_label(item, language)
        ],
        "base": money(invoice.base_amount),
        "total": money(invoice.total_amount),
        "withholding": _withholding(invoice, language),
        "note": document_note(invoice),
        "qr": qr,
        "look": document_look(invoice),
    }
    return render_to_string("invoice/invoice.html", context)


def invoice_page(ctx: OperationContext, invoice: Invoice, *, duplicate: bool = False) -> str:
    """``invoice``'s A4 with its VeriFactu QR, in its own language or else in the language of ``ctx``: the page its PDF
    is printed from and its screen shows."""
    qr = qr_of(replace(ctx, permissions=ctx.permissions | {QR_PERMISSION}), invoice)
    with translation.override(invoice.language or ctx.language):
        return render_document(invoice, duplicate=duplicate, qr=qr)
