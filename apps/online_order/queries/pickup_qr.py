"""The order-ahead address's QR (ONLINE_ORDER-F12): its card, the source the common QR piece (``base.qr_card.*``) shows,
prints and downloads as a PDF, and its image, the PNG or SVG its window downloads. Neither is an assistant tool."""

from django.utils import translation
from django.utils.translation import gettext, pgettext
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.online_order.schemas import NoIn
from base.qr import QrFileIn, QrOut, qr_file
from base.schemas.qr_cards import QrCardsOut

from .addresses import pickup_url


@operation(
    "online_order.pickup.cards",
    kind="query",
    permission="online_order.manage_settings",
    input=NoIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
)
def pickup_cards(ctx: OperationContext, data: NoIn) -> QrCardsOut:
    with translation.override(ctx.language):
        card = {"title": pgettext("QR card", "Pickup"), "scan": gettext("Scan to order"), "url": pickup_url(ctx)}
        return QrCardsOut(name=pgettext("file name", "Order-ahead QR code"), cards=[card])


@operation(
    "online_order.pickup.qr",
    kind="query",
    permission="online_order.manage_settings",
    input=QrFileIn,
    output=QrOut,
    ai=INTERNAL,
)
def pickup_qr(ctx: OperationContext, data: QrFileIn) -> dict:
    """The QR of the page where customers order ahead for pickup, as an image file: PNG to print or SVG to scale. A
    table's own QR is in online_order.qr_code.pdf."""
    return qr_file(pickup_url(ctx), data.format, f"{pgettext('file name', 'pickup-qr')}-{ctx.scope.key}")
