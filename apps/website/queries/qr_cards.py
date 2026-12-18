"""The website's QR cards (WEBSITE-F09), the source the common QR piece (``base.qr_card.*``) shows, prints and downloads
as a PDF: the card of the hub's address, or of that address right at its catalog. Not an assistant tool."""

from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.website.qr import CARDS, target_url
from apps.website.schemas import QrCardsIn
from base.schemas.qr_cards import QrCardsOut


@operation(
    "website.qr.cards",
    kind="query",
    permission="website.view",
    input=QrCardsIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
)
def qr_cards(ctx: OperationContext, data: QrCardsIn) -> QrCardsOut:
    name, scan, title = CARDS[data.target]
    with translation.override(ctx.language):
        card = {"title": str(title), "scan": str(scan), "url": target_url(ctx.scope.key, ctx.request, data.target)}
        return QrCardsOut(name=str(name), cards=[card])
