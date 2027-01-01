"""The QR of the menus' public page (COMBO-F18): its card, the source the common QR piece (``base.qr_card.*``) shows,
prints and downloads as a PDF, and the file its window downloads, a PNG to print or an SVG to scale."""

from django.utils import translation
from django.utils.translation import pgettext
from live.context import OperationContext
from live.operations import INTERNAL, operation

from base.qr import QrFileIn, QrOut, qr_file
from base.schemas.qr_cards import QrCardsOut

from ..schemas.publishing import ComboQrCardsIn
from .page import page_url


# Neither is an assistant tool: what the menu's builder shows, prints and downloads.
@operation("combo.qr.get", kind="query", permission="combo.view", input=QrFileIn, output=QrOut, ai=INTERNAL)
def get_qr(ctx: OperationContext, data: QrFileIn) -> dict:
    """Downloads the QR code of the business's public page of menus, as a PNG to print or an SVG to scale.

    The file comes in base64, with its name, its type and the address the QR opens."""
    return qr_file(page_url(ctx), data.format, f"{pgettext('file name', 'menu-qr')}-{ctx.scope.key}")


@operation(
    "combo.qr.cards",
    kind="query",
    permission="combo.view",
    input=ComboQrCardsIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
)
def qr_cards(ctx: OperationContext, data: ComboQrCardsIn) -> QrCardsOut:
    with translation.override(ctx.language):
        card = {"title": pgettext("QR card", "Menus"), "scan": pgettext("QR card", "Scan to see our menus"), "url": page_url(ctx)}
        return QrCardsOut(name=pgettext("file name", "Menus page QR code"), cards=[card])
