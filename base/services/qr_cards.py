"""The common QR piece on the business's receipt printer: each card of a source goes to Printing's queue as its own
paper, asked for by its operation's name as Sales asks for its tickets, with Printing's card paper (``qr_card``) for its
Receipt printer. With Printing off, or no printer of that function, nothing waits in the queue and the answer says
why."""

import uuid

from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from base import operations as platform
from base.queries.qr_cards import source_cards
from base.schemas.qr_cards import QrCard, QrCardsIn, QrCardsPrintOut

PRINT_JOB = "printing.job.create"
PRINTING_OFF = _("Printing is off: turn it on in Apps to print on the receipt printer.")
NO_RECEIPT_PRINTER = _("There is no receipt printer: add one in Printing to print the QR.")


def _refusal(ctx: OperationContext, message, code: str) -> Conflict:
    with translation.override(ctx.language):
        return Conflict(str(message), code=code)


def _paper(card: QrCard) -> dict:
    words = {"title": card.title, "scan": card.scan, "qr_data": card.url}
    return {**words, "detail": card.detail} if card.detail else words


def send_cards(ctx: OperationContext, cards: list[QrCard], app: str) -> dict:
    """Queues each of ``cards`` for the receipt printer in the name of ``app``; refused, none stays in the queue."""
    jobs, answer = [], None
    for card in cards:
        request = {
            "job_key": f"{app}-qr-{uuid.uuid7()}",
            "document_type": "qr_card",
            "document": _paper(card),
            "usage": "receipt",
            "source_app": app,
        }
        answer = platform.call(ctx, PRINT_JOB, request, unavailable=_refusal(ctx, PRINTING_OFF, "base.printing_off"))
        # No printer would ever take it: the refusal undoes the jobs with the rest of the command.
        if answer.job is None or answer.job.printer_id is None:
            raise _refusal(ctx, NO_RECEIPT_PRINTER, "base.no_receipt_printer")
        jobs.append(answer.job.id)
    return {"jobs": jobs, "printer": answer.job.printer_name, "waits_for_device": answer.waits_for_device}


@operation(
    "base.qr_card.print",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="printing.print",  # And the source's read asks for its own.
    input=QrCardsIn,
    output=QrCardsPrintOut,
    expose_api=True,
    not_for_models="system",
)
def print_qr_cards(ctx: OperationContext, asked: QrCardsIn) -> dict:
    """Prints the QR cards an app's source gives on the business's receipt printer, one print job per card.

    It takes the permission to print and the source's own. Refused when Printing is off or there is no receipt printer;
    when no device prints that printer now, the cards wait in its queue."""
    cards = source_cards(ctx, asked)
    return send_cards(ctx, cards.cards, asked.source.split(".", 1)[0])
