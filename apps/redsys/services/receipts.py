"""Printing the receipt of an online payment for the customer who stops by the till: on the receipt printer by Sales'
own print, the original while nothing printed it and a duplicate after, and the payment stops waiting for it. The row
of the payment is locked, so two prints at once give one original."""

from dataclasses import replace

from live.context import OperationContext
from live.operations import AI, operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.queries.listing import found, sales_reader
from apps.redsys.queries.receipts import with_sale
from apps.redsys.schemas.receipts import PrintIn
from apps.sale.schemas.sales import PaperOut
from base.operations import call

#: What Sales' print reads and does besides the sale, added to that call alone: the QR of its VeriFactu record goes on
#: the paper, and the paper goes to the printing queue.
PRINT_PERMISSIONS = frozenset({"verifactu.view_record", "printing.print"})
#: What the device printed itself: nothing went to the printing queue.
ON_THIS_DEVICE = {"queued": False, "job_id": None, "printer": None, "waits_for_device": False}


@operation(
    "redsys.payment.print_receipt",
    kind="command",
    permission=VIEW_PAYMENT,
    input=PrintIn,
    output=PaperOut,
    ai=AI(
        description="Prints the ticket of a card payment a customer made from their table's QR, by its id from "
        "redsys.payment.list, for when they come for it: the original while it is left to print, a duplicate after. "
        "When it cannot go to paper (no printer takes it, its fiscal document still pending) it fails and says why: "
        "nothing was printed. When the answer says no device that prints that printer is on, say it waits in that "
        "printer's queue, never that it was printed. It creates no sale nor fiscal document.",
        risk="normal",
        asks={
            "en": (
                "print the ticket of what table 4 paid on the phone",
                "the customer who paid by card from the table wants their ticket",
            ),
            "es": (
                "dame el tique de lo que ha pagado la mesa 4 con el móvil",
                "el cliente que ha pagado con el móvil desde la mesa quiere su tique",
            ),
        },
    ),
)
def print_receipt(ctx: OperationContext, data: PrintIn) -> dict:
    payment = with_sale(found(data.id, lock=True))
    printed = dict(ON_THIS_DEVICE)
    if not data.on_device:
        paper = {"sale_id": str(payment.sale_id), "duplicate": not payment.receipt_pending}
        printer = sales_reader(ctx)
        printer = replace(printer, permissions=printer.permissions | PRINT_PERMISSIONS)
        printed = call(printer, "sale.sale.print", paper).model_dump()
    payment.receipt_pending = False
    payment.save(update_fields=["receipt_pending"])
    record_event(ctx, events.PAYMENT_RECEIPT_PRINTED, {"id": str(payment.id), "sale_id": str(payment.sale_id)})
    return printed
