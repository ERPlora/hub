"""The common QR piece's paper: the cards of a source on an A4 page, three to a row, each with what scanning does, its
QR, its title and its detail, and its dashed edge to cut it out; the page a screen frames and prints and the PDF it
downloads are the same page. The source is a read of an app whose answer is ``QrCardsOut``, named by the screen and run
for whoever asks, with its own permission and refusals."""

import base64

from django.template.loader import render_to_string
from django.utils import translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live import pdf
from live.context import OperationContext
from live.errors import OperationError, PermissionDenied
from live.operations import operation, registry

from base import operations as platform
from base.qr import qr_image
from base.schemas.qr_cards import QrCardsFileOut, QrCardsIn, QrCardsOut, QrCardsPageOut

CONTENT_TYPE = "application/pdf"
NOT_A_SOURCE = _("These are not QR codes that can be printed.")
PDF_UNAVAILABLE = _("The PDF cannot be made right now. Try again later.")


def source_cards(ctx: OperationContext, asked: QrCardsIn) -> QrCardsOut:
    """The cards the source ``asked`` names gives ``ctx``'s person; never which reads exist."""
    op = registry.get(asked.source)
    if op is None or op.kind != "query" or not issubclass(op.output, QrCardsOut):
        with translation.override(ctx.language):
            raise PermissionDenied(gettext(NOT_A_SOURCE), code="base.qr_card_source_unknown")
    return platform.call(ctx, asked.source, asked.asked_params)


def drawn(url: str) -> str:
    """The QR of ``url`` as a PNG the page carries in itself."""
    return "data:image/png;base64," + base64.b64encode(qr_image(url, "png")).decode("ascii")


def cards_page(ctx: OperationContext, cards: QrCardsOut) -> str:
    """The whole A4 page of ``cards``, with its look in itself, in the language of ``ctx``."""
    return render_to_string(
        "base/qr_cards.html",
        {
            "language": ctx.language,
            "title": cards.name,
            "cards": [{**card.model_dump(), "image": drawn(card.url)} for card in cards.cards],
        },
    )


def cards_file(ctx: OperationContext, cards: QrCardsOut) -> dict:
    """``cards`` printed as a PDF named as they are; a server that cannot print says so in the language of ``ctx``."""
    try:
        content = pdf.render_pdf(cards_page(ctx, cards))
    except OSError as missing:
        # WeasyPrint's libraries are missing on this server (the image installs them).
        with translation.override(ctx.language):
            raise OperationError(str(PDF_UNAVAILABLE), code="base.pdf_unavailable", status=503) from missing
    return {
        "filename": f"{cards.name}.pdf",
        "content_type": CONTENT_TYPE,
        "content_base64": base64.b64encode(content).decode("ascii"),
    }


@operation(
    "base.qr_card.page",
    kind="query",
    permission=None,  # The source's own read asks for its permission.
    input=QrCardsIn,
    output=QrCardsPageOut,
    expose_api=True,
    not_for_models="system",
)
def qr_cards_page(ctx: OperationContext, asked: QrCardsIn) -> dict:
    """The A4 page of printable QR cards an app's source gives, as HTML: the tables' ordering codes, say. Each card with
    its title, detail, what scanning does and its QR.

    The source's own read checks its permission; a read that is no source of cards is refused. The same cards as a PDF
    come from base.qr_card.pdf, and on the receipt printer from base.qr_card.print."""
    return {"html": cards_page(ctx, source_cards(ctx, asked))}


@operation(
    "base.qr_card.pdf",
    kind="query",
    permission=None,  # The source's own read asks for its permission.
    input=QrCardsIn,
    output=QrCardsFileOut,
    expose_api=True,
    not_for_models="system",
)
def qr_cards_pdf(ctx: OperationContext, asked: QrCardsIn) -> dict:
    """The printable QR cards an app's source gives, as an A4 PDF in base64 to download; the same page base.qr_card.page
    shows.

    The source's own read checks its permission. Unavailable (503) when the server cannot make PDFs."""
    return cards_file(ctx, source_cards(ctx, asked))
