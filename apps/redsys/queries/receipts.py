"""The document of an online payment's sale, for the device to print it when no receipt printer takes it: whoever sees
the online payments gives the customer at the till their receipt, also when the sale is not theirs."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation

from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.models import Payment
from apps.redsys.queries.listing import found, sales_reader
from apps.redsys.schemas.listing import PaymentRefIn
from apps.redsys.schemas.receipts import ReceiptOut
from base.operations import call

NO_SALE = _("This payment has no sale, so it has no receipt.")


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
    ai=INTERNAL,
)
def receipt(ctx: OperationContext, data: PaymentRefIn) -> dict:
    payment = with_sale(found(data.id))
    reader, sale = sales_reader(ctx), {"sale_id": str(payment.sale_id)}
    return {
        "id": payment.id,
        "duplicate": not payment.receipt_pending,
        "sale": call(reader, "sale.sale.get", sale),
        "letterhead": call(reader, "sale.letterhead.get", sale),
    }
