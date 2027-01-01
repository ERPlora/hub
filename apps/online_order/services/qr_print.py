"""A table's QR card on the business's receipt printer, asked for by the assistant with the table said as a person says
it (ONLINE_ORDER-F02): the card the window of the tables' cards prints, sent by the common QR piece, whose refusals
(Printing off, no receipt printer) reach it as they are."""

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.online_order.models import TableCode
from apps.online_order.queries import code_row
from apps.online_order.queries.qr_cards import table_card
from apps.online_order.schemas.qr_cards import QrPrintOut
from apps.online_order.schemas.said import QrTableRefIn
from base.operations import call
from base.schemas.qr_cards import QrCard
from base.services.qr_cards import send_cards

NO_QR_CODE = _("This table has no QR yet: generate it first.")


@operation(
    "online_order.qr_code.print",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="online_order.view_qr_code",
    input=QrTableRefIn,
    output=QrPrintOut,
    expose_api=True,
    ai={
        # Without a word of printing: what names it is the QR it sends, never «print», which would push the other
        # apps' printing tools out of the requests that do not name a QR.
        "description": "Sends a table's QR card to the business's receipt machine, as a ticket: what scanning does, "
        "the QR of the table's ordering page, the table and its zone. The table by its id or as said, with its zone if "
        "it repeats. Without a QR yet, or with nowhere to send it (its app off, no receipt machine), it fails and says "
        "why: nothing came out. When the answer says the card waits in the queue, say so, never that it came out.",
        "risk": "normal",
        "check": "online_order.qr_code.table",
        "asks": {
            "en": (
                "give me table 4's QR code on a receipt",
                "I want the QR code of table 2 on a ticket",
            ),
            "es": (
                "sácame el QR de la mesa 4 en un tique",
                "quiero el código QR de la mesa 2 en tique",
            ),
        },
    },
)
def print_qr_code(ctx: OperationContext, data: QrTableRefIn) -> dict:
    """Prints a table's QR card on the business's receipt printer, as a ticket: what scanning does, the QR, the
    table and its zone. Without a QR yet, or with nowhere to send it (Printing turned off, no receipt printer), it
    fails with the reason and nothing comes out. waits_for_device tells whether it waits in the queue for a device
    to print it."""
    table = call(ctx, "table.table.get", data.model_dump(exclude_none=True))
    row = code_row(ctx, table, TableCode.objects.filter(table_id=table.id).first())
    with translation.override(ctx.language):
        if not row["url"]:
            raise Conflict(str(NO_QR_CODE), code="online_order.no_qr_code")
        card = QrCard(**table_card(row["number"], row["zone_name"], row["url"]))
    sent = send_cards(ctx, [card], "online_order")
    return {"job_id": sent["jobs"][0], "printer": sent["printer"], "waits_for_device": sent["waits_for_device"]}
