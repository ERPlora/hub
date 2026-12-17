"""A table's QR card on the business's receipt printer (ONLINE_ORDER-F02): Printing is asked for it by its operation's
name, as Sales asks for its tickets, with the card paper of Printing (``qr_card``) for its Receipt printer. The card
says what the sheet's card says. With Printing off, or no printer of that function, nothing waits in the queue and the
answer says why."""

import uuid

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.online_order.models import TableCode
from apps.online_order.queries import code_row
from apps.online_order.queries.qr_cards import card_words
from apps.online_order.schemas.qr_cards import QrPrintOut
from apps.online_order.schemas.said import QrTableRefIn
from base.operations import call

PRINT_JOB = "printing.job.create"
NO_QR_CODE = _("This table has no QR yet: generate it first.")
PRINTING_OFF = _("Printing is off: turn it on in Apps to print on the receipt printer.")
NO_RECEIPT_PRINTER = _("There is no receipt printer: add one in Printing to print the QR.")


def _refusal(ctx: OperationContext, message, code: str) -> Conflict:
    with translation.override(ctx.language):
        return Conflict(str(message), code=code)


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
    table = call(ctx, "table.table.get", data.model_dump(exclude_none=True))
    row = code_row(ctx, table, TableCode.objects.filter(table_id=table.id).first())
    if not row["url"]:
        raise _refusal(ctx, NO_QR_CODE, "online_order.no_qr_code")
    with translation.override(ctx.language):
        card = {**card_words(row["number"], row["zone_name"]), "qr_data": row["url"]}
    request = {
        "job_key": f"online_order-qr-{table.id}-{uuid.uuid7()}",
        "document_type": "qr_card",
        "document": card,
        "usage": "receipt",
        "source_app": "online_order",
        "source_ref": card["title"][:64],
    }
    answer = call(ctx, PRINT_JOB, request, unavailable=_refusal(ctx, PRINTING_OFF, "online_order.printing_off"))
    # No printer would ever take it: the refusal undoes the job with the rest of the command.
    if answer.job is None or answer.job.printer_id is None:
        raise _refusal(ctx, NO_RECEIPT_PRINTER, "online_order.no_receipt_printer")
    return {"job_id": answer.job.id, "printer": answer.job.printer_name, "waits_for_device": answer.waits_for_device}
