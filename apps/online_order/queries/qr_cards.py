"""The tables' QR cards on A4, as one PDF and as the page the screen frames and prints, the same page: three cards to a
row, each with what scanning does, the QR of the table's page, the table and its zone, and its dashed edge to cut it
out. The tables come as the QR list gives them, in the floor plan's order; one without a QR yet has no card."""

import base64

from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext, pgettext
from django.utils.translation import gettext_lazy as _
from live import pdf
from live.context import OperationContext
from live.errors import OperationError
from live.operations import INTERNAL, operation

from apps.online_order.schemas.qr_cards import MAX_CARDS, QrCardsIn, QrCardsPageOut, QrCardsPdfOut
from base.catalog_groups import every_row
from base.qr import qr_image

CONTENT_TYPE = "application/pdf"
#: The most tables a page of the QR list gives.
LIST_PAGE = 100
NO_QR_CODES = _("None of these tables has a QR yet: generate it first.")
PDF_UNAVAILABLE = _("The PDF cannot be made right now. Try again later.")


def coded_tables(ctx: OperationContext, table_ids=None) -> list:
    """The rows of the QR list with a QR, those of ``table_ids`` alone when given; none is refused."""
    wanted = set(table_ids) if table_ids else None
    rows = every_row(ctx, "online_order.qr_code.list", limit=MAX_CARDS, page_size=LIST_PAGE)
    coded = [row for row in rows if row.url and (wanted is None or row.table_id in wanted)]
    if not coded:
        with translation.override(ctx.language):
            raise OperationError(str(NO_QR_CODES), code="online_order.no_qr_codes", status=409)
    return coded


def drawn(url: str) -> str:
    """The QR of ``url`` as a PNG the page carries in itself."""
    return "data:image/png;base64," + base64.b64encode(qr_image(url, "png")).decode("ascii")


def card_words(number: str, zone_name: str | None) -> dict:
    """What a card says, in the language active: what scanning does, the table and, when it has one, its zone. The
    sheet and the receipt printer's card say the same."""
    words = {"scan": gettext("Scan to order"), "title": gettext("Table %(number)s") % {"number": number}}
    return {**words, "detail": zone_name} if zone_name else words


def cards_page(ctx: OperationContext, rows) -> str:
    """The whole A4 page of the cards of ``rows``, with its look in itself, in the language of ``ctx``."""
    with translation.override(ctx.language):
        return render_to_string(
            "online_order/qr_cards.html",
            {
                "language": ctx.language,
                "title": gettext("QR codes of the tables"),
                "cards": [{**card_words(row.number, row.zone_name), "image": drawn(row.url)} for row in rows],
            },
        )


def cards_pdf(ctx: OperationContext, rows) -> bytes:
    """The cards of ``rows`` printed as a PDF; a server that cannot print says so in the language of ``ctx``."""
    page = cards_page(ctx, rows)
    try:
        return pdf.render_pdf(page)
    except OSError as missing:
        # WeasyPrint's libraries are missing on this server (the image installs them).
        with translation.override(ctx.language):
            raise OperationError(str(PDF_UNAVAILABLE), code="online_order.pdf_unavailable", status=503) from missing


def file_name(ctx: OperationContext) -> str:
    with translation.override(ctx.language):
        return f"{pgettext('file name', 'Table QR codes')}.pdf"


@operation(
    "online_order.qr_code.pdf",
    kind="query",
    permission="online_order.view_qr_code",
    input=QrCardsIn,
    output=QrCardsPdfOut,
    expose_api=True,
    ai={
        "description": "One A4 PDF file with the QR card of each table, to print and cut out: what scanning does, "
        "the table's QR, its number and its zone, in the floor plan's order. Only the tables given by id, or every "
        "table; a table without a QR yet has no card.",
        "asks": {
            "en": (
                "prepare the tables' QR codes for printing",
                "I need every table's QR code to print them",
            ),
            "es": (
                "bájame los códigos QR de las mesas",
                "necesito los códigos QR de todas las mesas para imprimirlos",
            ),
        },
    },
)
def tables_qr_pdf(ctx: OperationContext, params: QrCardsIn) -> dict:
    rows = coded_tables(ctx, params.table_ids)
    return {
        "filename": file_name(ctx),
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(cards_pdf(ctx, rows)).decode("ascii"),
    }


@operation(
    "online_order.qr_code.page",
    kind="query",
    permission="online_order.view_qr_code",
    input=QrCardsIn,
    output=QrCardsPageOut,
    expose_api=True,
    ai=INTERNAL,
)
def tables_qr_page(ctx: OperationContext, params: QrCardsIn) -> dict:
    """The page of the PDF, for the screen to show and print; the assistant hands the PDF instead."""
    return {"html": cards_page(ctx, coded_tables(ctx, params.table_ids))}
