"""A sale's receipt as a PDF (SALE-F29): the paper the receipt printer prints, on a strip as wide as its paper, for the
receipt's window to share it or send it by email. Every datum is ``receipt_paper``'s, the printer's own; this only lays
them out (``templates/sale/receipt.html``) in the language of who asks, and Invoicing prints the page as its own PDFs."""

import base64
import io
from decimal import Decimal

import pypdfium2
import pypdfium2.raw as pdfium

from django.template.loader import render_to_string
from django.utils import translation
from live.context import OperationContext
from live.operations import operation

from apps.invoice.queries.pdf import CONTENT_TYPE, file_name, pdf_of
from apps.sale.queries.receipt_paper import receipt_paper
from apps.sale.queries.sales import sale_detail, visible_sale
from apps.sale.schemas.sales import SaleOut, SalePdfOut, SalePrintIn
from base.business import currency_decimals, money_text, quantity_text, quantity_with_unit


#: What is left of the strip under its last line when it is cut, in points: 4 mm, as the paper's own margin.
UNDER_THE_LAST_LINE = 4 / 25.4 * 72


class _Money:
    """The paper's amounts (major units, as the printer takes them) written as the Hub writes money."""

    def __init__(self, currency: str) -> None:
        self.currency, self.decimals = currency, currency_decimals(currency)

    def __call__(self, amount: float) -> str:
        return money_text(Decimal(str(amount)).scaleb(self.decimals), self.currency)


def _item(item: dict, money: _Money) -> dict:
    """A line as the printer prints it: «2x Coffee» and its amount, or, sold by a measure, its name and under it
    «0,35 kg × 32,00 € / kg»; then the dishes of its menu, its options and its note."""
    quantity = Decimal(str(item["quantity"]))
    details = [*item.get("components", []), *item.get("modifiers", [])]
    if item.get("notes"):
        details.append(item["notes"])
    if not item.get("unit"):
        return {"name": f"{quantity_text(quantity)}x {item['name']}", "amount": money(item["total"]), "details": details}
    per = f" / {item['price_per']}" if item.get("price_per") else ""
    measure = f"{quantity_with_unit(quantity, item['unit'])} × {money(item['unit_price'])}{per}"
    return {"name": item["name"], "amount": money(item["total"]), "details": [measure, *details]}


def _taxes(kind: str, document: dict, money: _Money) -> tuple[list[dict], list[dict]]:
    """The table of rates a full invoice carries, and the tax lines under the subtotal: a ticket's, one per rate with
    its quota; a full invoice's, one with the whole quota."""
    rows = [{"label": row["label"], "base": money(row["base"]), "tax": money(row["tax"])} for row in document["tax_breakdown"]]
    if kind == "invoice" or not rows:
        return rows, [{"label": document["tax_label"], "amount": money(document["tax_amount"])}]
    return [], [{"label": row["label"], "amount": row["tax"]} for row in rows]


def _payment(document: dict, money: _Money) -> list[dict]:
    """What paid it: the method with what it took and what other apps added to it (a tip)."""
    rows = [{"label": document["payment_method"], "amount": money(document["paid"])}] if document["payment_method"] else []
    return rows + [{"label": added["label"], "amount": money(added["amount"])} for added in document.get("added", [])]


def receipt_page(ctx: OperationContext, kind: str, document: dict, record: dict | None, currency: str) -> str:
    """The whole page of the receipt ``document`` (``receipt_paper``), with its look in itself, in the language of
    ``ctx``; with ``record``, VeriFactu's QR opens it, as on the printed paper."""
    money = _Money(currency)
    breakdown, taxes = _taxes(kind, document, money)
    with translation.override(ctx.language):
        return render_to_string(
            "sale/receipt.html",
            {
                "language": ctx.language,
                "invoice": kind == "invoice",
                "paper": document,
                "qr_image": record["qr_svg"] if record and document.get("qr_data") else "",
                "address": [line for line in document.get("business_address", "").split("\n") if line],
                "items": [_item(item, money) for item in document["items"]],
                "breakdown": breakdown,
                "taxes": taxes,
                "subtotal": money(document["subtotal"]),
                "total": money(document["total"]),
                "payment": _payment(document, money),
                "change": money(document["change"]) if document["change"] > 0 else "",
            },
        )


def cut(content: bytes) -> bytes:
    """The strip cut under its last line, as the receipt printer cuts its paper: the page (``@page``) has room for any
    receipt, and a longer one goes on to the next."""
    document = pypdfium2.PdfDocument(content)
    last = document[len(document) - 1]
    shown = last.get_objects(filter=[pdfium.FPDF_PAGEOBJ_TEXT, pdfium.FPDF_PAGEOBJ_IMAGE])
    left, bottom, right, top = last.get_mediabox()
    lowest = min((each.get_bounds()[1] for each in shown), default=bottom)
    last.set_mediabox(left, max(lowest - UNDER_THE_LAST_LINE, bottom), right, top)
    cut_out = io.BytesIO()
    document.save(cut_out)
    return cut_out.getvalue()


@operation(
    "sale.sale.pdf",
    kind="query",
    permission="sale.view_sale",
    input=SalePrintIn,
    output=SalePdfOut,
    expose_api=True,
    ai={
        # A file with the customer's name, and on a full invoice their tax ID, for a person to keep or send: no
        # automation runs it alone.
        "risk": "high",
        "asks": {
            "en": (
                "give me the receipt of sale 7 as a PDF",
                "I want that ticket in PDF to send it to the customer",
            ),
            "es": (
                "pásame en PDF el tique de la venta 7",
                "quiero ese tique en PDF para mandárselo al cliente",
            ),
        },
        "description": "Writes the PDF file of a sale's receipt (or its full invoice), by the sale's id or number, for "
        "the person to keep or send: the paper the receipt printer prints, with its VeriFactu QR. duplicate marks it as "
        "a copy. With its fiscal document still pending or its VeriFactu record unreadable, it fails and says why.",
    },
)
def sale_pdf(ctx: OperationContext, data: SalePrintIn) -> dict:
    sale = visible_sale(ctx, data.sale_id, data.sale)
    with translation.override(ctx.language):
        detail = SaleOut.model_validate(sale_detail(sale))
    kind, document, record = receipt_paper(ctx, detail, duplicate=data.duplicate)
    content = cut(pdf_of(ctx, receipt_page(ctx, kind, document, record, detail.currency)))
    return {
        "filename": file_name(document["receipt_id"]),
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(content).decode("ascii"),
    }
