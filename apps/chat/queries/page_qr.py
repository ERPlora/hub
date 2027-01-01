"""The chat page's QR (CHAT-F04): its card, the source the common QR piece (``base.qr_card.*``) shows, prints and
downloads as a PDF, and its image, the PNG or SVG its window downloads."""

from django.utils import translation
from django.utils.translation import pgettext
from live.context import OperationContext
from live.operations import AI, INTERNAL, operation

from apps.chat.schemas import NoIn
from apps.chat.schemas.page_qr import PageQrOut
from base.operations import business_name
from base.qr import QrFileIn, qr_file
from base.schemas.qr_cards import QrCardsOut

from .settings import MANAGE, page_url


@operation(
    "chat.page.cards",
    kind="query",
    permission=MANAGE,
    input=NoIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
)
def page_cards(ctx: OperationContext, data: NoIn) -> QrCardsOut:
    with translation.override(ctx.language):
        # A demo has no name: its card is titled as the page it opens.
        title = business_name(ctx.scope) or pgettext("QR card", "Chat")
        card = {"title": title, "scan": pgettext("QR card", "Scan to write to us"), "url": page_url(ctx)}
        return QrCardsOut(name=pgettext("file name", "Chat page QR code"), cards=[card])


@operation(
    "chat.page.qr",
    kind="query",
    permission=MANAGE,
    input=QrFileIn,
    output=PageQrOut,
    ai=AI(
        description="The QR code that takes whoever scans it to the page where visitors reach the team, as an image, "
        "PNG or SVG, for the person to keep.",
        asks={
            "en": ("give me the QR code of the website chat", "I need the website chat QR code as an image"),
            "es": ("dame el código QR del chat de la web", "necesito el QR del chat de la web en imagen"),
        },
    ),
)
def page_qr(ctx: OperationContext, data: QrFileIn) -> dict:
    """The chat page's QR code as an image file, PNG (to print) or SVG (to scale), for the person to download or keep.

    Scanning it opens the page where visitors write to the team; the page's address itself is in chat.settings.get."""
    return qr_file(page_url(ctx), data.format, f"{pgettext('file name', 'chat-qr')}-{ctx.scope.key}")
