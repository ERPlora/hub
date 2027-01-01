"""The tables' QR cards, the source the common QR piece (``base.qr_card.*``) prints: a card per table with a QR, as the
QR list gives them, in the floor plan's order, each with what scanning does, the address of the table's page, the table
and its zone; one without a QR yet has no card. The assistant downloads them as the piece's PDF."""

from django.utils import translation
from django.utils.translation import gettext, pgettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import OperationError
from live.operations import INTERNAL, operation

from apps.online_order.schemas.qr_cards import MAX_CARDS, TableQrCardsIn
from base.catalog_groups import every_row
from base.queries.qr_cards import cards_file
from base.schemas.qr_cards import QrCardsFileOut, QrCardsOut

#: The most tables a page of the QR list gives.
LIST_PAGE = 100
NO_QR_CODES = _("None of these tables has a QR yet: generate it first.")


def coded_tables(ctx: OperationContext, table_ids=None) -> list:
    """The rows of the QR list with a QR, those of ``table_ids`` alone when given; none is refused."""
    wanted = set(table_ids) if table_ids else None
    rows = every_row(ctx, "online_order.qr_code.list", limit=MAX_CARDS, page_size=LIST_PAGE)
    coded = [row for row in rows if row.url and (wanted is None or row.table_id in wanted)]
    if not coded:
        with translation.override(ctx.language):
            raise OperationError(str(NO_QR_CODES), code="online_order.no_qr_codes", status=409)
    return coded


def table_card(number: str, zone_name: str | None, url: str) -> dict:
    """A table's card, in the language active: what scanning does, the table, its zone when it has one, and its page."""
    title = gettext("Table %(number)s") % {"number": number}
    return {"title": title, "detail": zone_name, "scan": gettext("Scan to order"), "url": url}


def tables_cards(ctx: OperationContext, table_ids=None) -> QrCardsOut:
    rows = coded_tables(ctx, table_ids)
    with translation.override(ctx.language):
        name = pgettext("file name", "Table QR codes")
        return QrCardsOut(name=name, cards=[table_card(row.number, row.zone_name, row.url) for row in rows])


@operation(
    "online_order.qr_code.cards",
    kind="query",
    permission="online_order.view_qr_code",
    input=TableQrCardsIn,
    output=QrCardsOut,
    expose_api=False,
    ai=INTERNAL,
)
def tables_qr_cards(ctx: OperationContext, params: TableQrCardsIn) -> QrCardsOut:
    """The source the window of the cards names; the assistant hands the PDF instead."""
    return tables_cards(ctx, params.table_ids)


@operation(
    "online_order.qr_code.pdf",
    kind="query",
    permission="online_order.view_qr_code",
    input=TableQrCardsIn,
    output=QrCardsFileOut,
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
def tables_qr_pdf(ctx: OperationContext, params: TableQrCardsIn) -> dict:
    """One A4 PDF file with the QR card of each table, to print and cut out. A card says what scanning does and
    carries the table's QR, its number and its zone, in the floor plan's order. It takes the tables given by id or
    every table; one without a QR yet has no card."""
    return cards_file(ctx, tables_cards(ctx, params.table_ids))
