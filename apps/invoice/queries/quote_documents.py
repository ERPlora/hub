"""The A4 page and the PDF of a quote (INVOICE-F33), on the sheet of an invoice: it calls itself a quote, says its
validity, is headed by the business's issuer and never carries a QR."""

import base64
from functools import partial

from babel.numbers import format_decimal
from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import operation

from apps.customer.addresses import address_line
from apps.invoice.document_issuer import issuer_vat_number
from apps.invoice.line_kinds import LineKind
from apps.invoice.models import Issuer
from apps.invoice.models_quote import Quote
from apps.invoice.queries.document_look import document_look
from apps.invoice.queries.documents import _money, _tax_label, percent, short_date
from apps.invoice.queries.pdf import CONTENT_TYPE, file_name, pdf_of
from apps.invoice.queries.printed_rows import printed_blocks, printed_rows
from apps.invoice.queries.quotes import find_quote, live_card
from apps.invoice.schemas.pdf import QuotePdfOut
from apps.invoice.schemas.quotes import QuoteRefIn
from apps.tax.queries.jurisdiction import business_tax_kind
from base.business import country_name
from base.operations import business_name

DOC_QUOTE = _("Quote")
VALID_UNTIL = _("Valid until")
CUSTOMER = _("Customer")


def _issuer(ctx: OperationContext) -> dict:
    """The business on top: its issuer as set up (INVOICE-F21), else the name it goes by."""
    issuer = Issuer.objects.first()
    if issuer is None or not issuer.configured:
        return {"name": business_name(ctx.scope), "address": "", "vat_number": ""}
    vat_number = issuer_vat_number(issuer.tax_id, issuer.country, intra_eu_operator=issuer.intra_eu_operator)
    return {"name": issuer.legal_name, "address": issuer.address_line, "vat_number": vat_number}


def _party(quote: Quote, language: str) -> dict:
    """The customer's box, as the quote's sheet shows it: its name and, while it goes on with a card
    (``live_card``), the card's address, with its country named in ``language``, and tax ID."""
    party = {"label": gettext(CUSTOMER), "name": quote.customer_name, "contact": quote.customer_contact}
    card = live_card(quote)
    if card is None:
        return party
    address = ", ".join(part for part in (address_line(card), country_name(card.country, language)) if part)
    return {**party, "address": address, "tax_id": card.tax_id}


def _taxes(quote: Quote, language: str) -> list[dict]:
    """The tax of each rate, as the lines closed it, in the order the rates first appear."""
    by_rate: dict = {}
    for line in quote.lines.filter(kind=LineKind.ITEM):
        base, tax = by_rate.get(line.tax_rate, (0, 0))
        by_rate[line.tax_rate] = (base + line.base_amount, tax + line.tax_amount)
    kind = business_tax_kind()
    rows = []
    for rate, (base, tax) in by_rate.items():
        item = {"qualification": "subject", "tax": kind, "rate": rate, "base": base, "quota": tax}
        rows += [
            {"label": label, "base": _money(base, quote.currency, language), "amount": _money(amount, quote.currency, language)}
            for label, base, amount in _tax_label(item, language)
        ]
    return rows


def quote_facts(quote: Quote) -> list[tuple[str, str]]:
    """What a quote's page and its email say under its number, in the active language."""
    return [(gettext("Date"), short_date(quote.date)), (gettext(VALID_UNTIL), short_date(quote.valid_until))]


def issuer_name(ctx: OperationContext) -> str:
    return _issuer(ctx)["name"]


def _item(language: str, money, line) -> dict:
    return {
        "description": line.description,
        "quantity": format_decimal(line.quantity.normalize(), locale=language),
        "unit_price": money(line.unit_price),
        "tax_rate": percent(line.tax_rate, language),
        "amount": money(line.base_amount),
    }


def render_quote(ctx: OperationContext, quote: Quote) -> str:
    """The A4 page of ``quote`` in the active language."""
    language = translation.get_language() or "en"
    money = partial(_money, currency=quote.currency, language=language)
    context = {
        "number": quote.number,
        "kind": "",
        "issuer": _issuer(ctx),
        "party": _party(quote, language),
        "facts": quote_facts(quote),
        "language": language,
        "title": gettext(DOC_QUOTE),
        "duplicate": False,
        "discounted": False,
        "columns": 5,
        "lines": printed_rows(quote.lines.all(), partial(_item, language, money), money),
        **printed_blocks(quote.blocks),
        "taxes": _taxes(quote, language),
        "base": money(quote.base_amount),
        "total": money(quote.total_amount),
        "withholding": None,
        "note": quote.notes,
        "qr": None,
        "look": document_look(quote),
    }
    return render_to_string("invoice/invoice.html", context)


def quote_page(ctx: OperationContext, quote: Quote) -> str:
    """The A4 of ``quote`` in the language of ``ctx``: the page its PDF is printed from and its screen shows."""
    with translation.override(ctx.language):
        return render_quote(ctx, quote)


def printed_quote(ctx: OperationContext, quote: Quote) -> bytes:
    """The PDF of ``quote``'s A4 in the language of ``ctx``."""
    return pdf_of(ctx, quote_page(ctx, quote))


@operation(
    "invoice.quote.pdf",
    kind="query",
    permission="invoice.view_quote",
    input=QuoteRefIn,
    output=QuotePdfOut,
    expose_api=True,
    ai={
        # A file with the customer's name for a person to download: no automation runs it alone.
        "risk": "high",
        "asks": {
            "en": (
                "give me quote PRE-2026-000001 as a PDF",
                "save the Reformas Lema quote as a PDF, I want to print it",
            ),
            "es": (
                "dame el PDF del presupuesto PRE-2026-000001",
                "bájame en PDF el presupuesto de Reformas Lema, que lo quiero imprimir",
            ),
        },
        "description": "One quote (by its number) for the person to download, on the A4 page of an invoice: titled "
        "quote and with its validity.",
    },
)
def quote_pdf(ctx: OperationContext, params: QuoteRefIn) -> dict:
    """Write one quote, by its id or number, as a PDF file for the person to download: the A4 page of an invoice, titled
    quote and with its validity."""
    quote = find_quote(params.quote_id, params.number)
    return {
        "filename": file_name(quote.number),
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(printed_quote(ctx, quote)).decode("ascii"),
    }
