"""The document of an online payment's sale, for the device to print it when no receipt printer takes it: whoever sees
the online payments gives the customer at the till their receipt, also when the sale is not theirs. It is the sale's
document as Sales paints it, with its footer and its code to ask for the full invoice, and it carries the QR of its
VeriFactu record, read as the receipt printer's paper reads it, or it is not printed at all."""

from dataclasses import replace

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import operation

from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.models import Payment
from apps.redsys.queries.listing import found, sales_reader
from apps.redsys.schemas.listing import PaymentRefIn
from apps.redsys.schemas.receipts import ReceiptOut
from apps.sale.queries.paper_record import paper_record
from base.operations import call

NO_SALE = _("This payment has no sale, so it has no receipt.")
#: What reading the paper adds besides the sale, to those calls alone: the QR of its VeriFactu record goes on it.
READ_RECORD = frozenset({"verifactu.view_record"})


def paper_reader(ctx: OperationContext) -> OperationContext:
    reader = sales_reader(ctx)
    return replace(reader, permissions=reader.permissions | READ_RECORD)


def with_sale(payment: Payment) -> Payment:
    if payment.sale_id is None:
        raise Conflict(str(NO_SALE), code="redsys.no_sale")
    return payment


@operation(
    "redsys.payment.receipt",
    kind="query",
    permission=VIEW_PAYMENT,
    input=PaymentRefIn,
    output=ReceiptOut,
    expose_api=True,
    # The screen's paper, printed by the device: the assistant prints with redsys.payment.print_receipt.
    not_for_models="system",
)
def receipt(ctx: OperationContext, data: PaymentRefIn) -> dict:
    """Reads the document of an online payment's sale for the device to print it itself, with the QR of its VeriFactu
    record.

    It brings the sale, the letterhead and the footer of Sales' settings. It prints and marks nothing:
    redsys.payment.print_receipt prints it on the receipt printer, or notes that the device printed it. A payment
    without a sale is refused."""
    payment = with_sale(found(data.id))
    reader, ref = paper_reader(ctx), {"sale_id": str(payment.sale_id)}
    sale = call(reader, "sale.sale.get", ref)
    return {
        "id": payment.id,
        "duplicate": not payment.receipt_pending,
        "sale": sale,
        "letterhead": call(reader, "sale.letterhead.get", ref),
        "settings": call(reader, "sale.pos_settings.get", {}),
        "record": paper_record(reader, sale),
    }
