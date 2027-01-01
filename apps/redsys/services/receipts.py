"""Printing the receipt of an online payment for the customer who stops by the till: on the receipt printer by Sales'
own print, the original while nothing printed it and a duplicate after, and the payment stops waiting for it. The row
of the payment is locked, so two prints at once give one original."""

from dataclasses import replace

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.queries.listing import found
from apps.redsys.queries.receipts import paper_reader, with_sale
from apps.redsys.schemas.receipts import PrintIn
from apps.sale.schemas.sales import PaperOut
from base.operations import call

#: What Sales' print does besides reading the paper, added to that call alone: the paper goes to the printing queue.
PRINT_PERMISSIONS = frozenset({"printing.print"})
#: What the device printed itself: nothing went to the printing queue.
ON_THIS_DEVICE = {"queued": False, "job_id": None, "printer": None, "waits_for_device": False}


@operation(
    "redsys.payment.print_receipt",
    kind="command",
    permission=VIEW_PAYMENT,
    input=PrintIn,
    output=PaperOut,
    expose_api=True,
)
def print_receipt(ctx: OperationContext, data: PrintIn) -> dict:
    """Prints the receipt of an online payment on the business's receipt printer: the original while it is pending, a
    duplicate after.

    The payment stops waiting for it. With on_device, the device printed it itself and it is only noted. A payment
    without a sale is refused, and so is a print without a receipt printer or with the sale's fiscal document still
    pending. It creates no fiscal document."""
    payment = with_sale(found(data.id, lock=True))
    printed = dict(ON_THIS_DEVICE)
    if not data.on_device:
        paper = {"sale_id": str(payment.sale_id), "duplicate": not payment.receipt_pending}
        printer = paper_reader(ctx)
        printer = replace(printer, permissions=printer.permissions | PRINT_PERMISSIONS)
        printed = call(printer, "sale.sale.print", paper).model_dump()
    payment.receipt_pending = False
    payment.save(update_fields=["receipt_pending"])
    record_event(ctx, events.PAYMENT_RECEIPT_PRINTED, {"id": str(payment.id), "sale_id": str(payment.sale_id)})
    return printed
