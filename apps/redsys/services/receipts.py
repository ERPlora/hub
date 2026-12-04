"""Printing the receipt of an online payment for the customer who stops by the till: on the receipt printer by Sales'
own print, the original while nothing printed it and a duplicate after, and the payment stops waiting for it. The row
of the payment is locked, so two prints at once give one original."""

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

#: What the device printed itself: nothing went to the printing queue.
ON_THIS_DEVICE = {"queued": False, "job_id": None, "printer": None, "waits_for_device": False}


@operation(
    "redsys.payment.print_receipt",
    kind="command",
    permission=VIEW_PAYMENT,
    input=PrintIn,
    output=PaperOut,
    ai=AI(
        description="Prints the receipt of an online payment, by its id from redsys.payment.list, on the receipt "
        "printer, for the customer who paid from their table's QR and stops by the till: the original while it is left "
        "to print, a duplicate after. With no receipt printer for it or its fiscal document still pending, it fails and "
        "says why: nothing was printed. When the answer says no device that prints that printer is on, say it waits in "
        "that printer's queue, never that it was printed. It creates no sale nor fiscal document.",
        risk="normal",
        asks={
            "en": (
                "print the receipt of what table 4 paid on the phone",
                "the customer who paid by card from the table is at the till: give them their receipt",
            ),
            "es": (
                "sácame el tique de lo que ha pagado la mesa 4 con el móvil",
                "imprime el tique del cliente que ha pagado con el móvil desde la mesa",
            ),
        },
    ),
)
def print_receipt(ctx: OperationContext, data: PrintIn) -> dict:
    payment = with_sale(found(data.id, lock=True))
    printed = dict(ON_THIS_DEVICE)
    if not data.on_device:
        paper = {"sale_id": str(payment.sale_id), "duplicate": not payment.receipt_pending}
        printed = call(sales_reader(ctx), "sale.sale.print", paper).model_dump()
    payment.receipt_pending = False
    payment.save(update_fields=["receipt_pending"])
    record_event(ctx, events.PAYMENT_RECEIPT_PRINTED, {"id": str(payment.id), "sale_id": str(payment.sale_id)})
    return printed
