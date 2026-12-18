"""The routes of the common QR piece: the page a screen frames and the PDF it downloads are reads with their source's
params in the query as JSON; sending the cards to the receipt printer is a command."""

from live.ninja import bind, run_operation
from ninja import Query, Router

from base import queries, services
from base.framed_page import PAGE_RESPONSE, framed_page
from base.schemas.qr_cards import QrCardsIn

router = Router()


@bind(router, "base.qr_card.page", "/qr_cards/page", openapi_extra=PAGE_RESPONSE)
async def qr_cards_page(request, params: Query[QrCardsIn]):
    return framed_page(await run_operation(request, queries.qr_cards.qr_cards_page, params))


@bind(router, "base.qr_card.pdf", "/qr_cards/pdf")
async def qr_cards_pdf(request, params: Query[QrCardsIn]):
    return await run_operation(request, queries.qr_cards.qr_cards_pdf, params)


@bind(router, "base.qr_card.print", "/qr_cards/print")
async def qr_cards_print(request, data: QrCardsIn):
    return await run_operation(request, services.qr_cards.print_qr_cards, data)
