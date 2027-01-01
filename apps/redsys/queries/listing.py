"""The online payments as the staff reads them: everyone who sees them sees all of them, the employee too, since the
customer who stops by the till may be anybody's. Their sale is read in Sales with «see everyone's sales» added to that
call alone, and it opens only for whoever Sales lets see it."""

from dataclasses import replace
from uuid import UUID

from django.db.models import Q, Sum
from django.db.models.functions import Coalesce, Lower
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.operations import AI, INTERNAL, operation

from apps.redsys.apps import VIEW_PAYMENT
from apps.redsys.models import Payment, Refund
from apps.redsys.queries.payments import PAYMENT_NOT_FOUND
from apps.redsys.schemas.listing import PaymentListIn, PaymentOut, PaymentPage, PaymentRefIn, ToPrintOut
from apps.redsys.schemas.settings import NoIn
from base.operations import call
from base.ordering import list_order
from base.text_search import contains_text

#: What reading a payment's sale adds to the caller: the sale is nobody's, or the waiter's who served the table, and
#: whoever sees the online payments may see no sales at all.
ALL_SALES = frozenset({"sale.view_sale", "sale.view_all_sales"})
ROW = ("id", "created_at", "title", "amount", "order_number", "status", "receipt_pending")


def found(payment_id: UUID, *, lock: bool = False) -> Payment:
    """The payment ``payment_id``, its row locked if ``lock``."""
    payments = Payment.objects.select_for_update() if lock else Payment.objects
    payment = payments.filter(pk=payment_id).first()
    if payment is None:
        raise NotFound(str(PAYMENT_NOT_FOUND), code="redsys.payment_not_found")
    return payment


def sales_reader(ctx: OperationContext) -> OperationContext:
    return replace(ctx, permissions=ctx.permissions | ALL_SALES)


def _with_refunded(payments):
    done = Q(refunds__status=Refund.Status.DONE)
    return payments.annotate(refunded=Coalesce(Sum("refunds__amount", filter=done), 0))


def _row(payment: Payment) -> dict:
    return {field: getattr(payment, field) for field in ROW} | {"refunded": payment.refunded}


def _list_row(payment: Payment) -> dict:
    receipt = None if payment.sale_id is None else "pending" if payment.receipt_pending else "printed"
    return _row(payment) | {"sale_id": payment.sale_id, "receipt": receipt}


#: What each column of the list sorts by: a title in any case; ties by when the payment started.
PAYMENT_ORDER = {
    "created_at": ("created_at",),
    "title": (Lower("title"), "created_at"),
    "amount": ("amount", "created_at"),
    "order_number": ("order_number",),
    "status": ("status", "created_at"),
}


@operation(
    "redsys.payment.list",
    kind="query",
    permission=VIEW_PAYMENT,
    input=PaymentListIn,
    output=PaymentPage,
    expose_api=True,
    ai=AI(
        description="Lists the online payments, those customers made or started from their table's QR, newest "
        "first: when, the check («Mesa 4»), the amount and what was given back, the order number in Redsys's portal, the "
        "status (unconfirmed, paid, not paid, refund pending, refunded, partly refunded or test payment) and whether "
        "its receipt is left to print. Search by check or order number, filter by status; a page at a time.",
        asks={
            "en": (
                "which card payments from the tables are unconfirmed?",
                "find the online payment of order 261200000012",
            ),
            "es": (
                "¿qué pagos de las mesas están sin confirmar?",
                "busca el pago online del pedido 261200000012",
            ),
        },
    ),
)
def list_payments(ctx: OperationContext, params: PaymentListIn) -> dict:
    """Lists the online payments customers made or started from their table's QR, newest first, searched by check or
    order number and filtered by status.

    A page at a time. Each row has when, the check («Mesa 4»), the amount and what was given back, the order number
    in Redsys's portal, the status and whether its receipt is left to print. One payment in full is
    redsys.payment.get."""
    payments = Payment.objects.all()
    if params.search and params.search.strip():
        payments = payments.filter(contains_text(params.search.strip(), "title", "order_number"))
    if params.status is not None:
        payments = payments.filter(status=params.status)
    order = list_order(*PAYMENT_ORDER[params.sort], descending=params.dir == "desc")
    page = _with_refunded(payments).order_by(*order)[params.offset : params.offset + params.limit]
    return {"rows": [_list_row(payment) for payment in page], "total": payments.count()} | {
        "limit": params.limit,
        "offset": params.offset,
    }


def _sale(ctx: OperationContext, sale_id: UUID) -> dict:
    """The sale by its number, and whether Sales lets the caller open it."""
    ref = {"sale_id": str(sale_id)}
    try:
        return {"id": sale_id, "number": call(ctx, "sale.sale.get", ref).number, "opens": True}
    except (NotFound, PermissionDenied):
        return {"id": sale_id, "number": call(sales_reader(ctx), "sale.sale.get", ref).number, "opens": False}


@operation(
    "redsys.payment.get",
    kind="query",
    permission=VIEW_PAYMENT,
    input=PaymentRefIn,
    output=PaymentOut,
    expose_api=True,
    # What names a payment on the assistant's card; the list is what answers a person.
    ai=INTERNAL,
)
def get_payment(ctx: OperationContext, data: PaymentRefIn) -> dict:
    """Reads one online payment by its id, in full: its lines, the check's discount, the bank's authorisation code, the
    environment, its sale in Sales and its refunds.

    Also who decided it by hand and when, and whether the caller may open its sale. The payments are listed by
    redsys.payment.list."""
    payment = _with_refunded(Payment.objects.filter(pk=found(data.id).pk)).get()
    return _row(payment) | {
        "lines": payment.lines,
        # The lines are kept as the customer read them, at their price: the rest is what the check's discount took off.
        "discount": sum(line["amount"] for line in payment.lines) - payment.amount if payment.lines else 0,
        "authorization_code": payment.authorization_code,
        "environment": payment.environment,
        "sale": None if payment.sale_id is None else _sale(ctx, payment.sale_id),
        "refunds": list(payment.refunds.values()),
        "decided_by": payment.decided_by,
        "decided_at": payment.decided_at,
    }


@operation(
    "redsys.payment.count_to_print",
    kind="query",
    permission=VIEW_PAYMENT,
    input=NoIn,
    output=ToPrintOut,
    expose_api=True,
    # The bell's counter.
    ai=INTERNAL,
)
def count_to_print(ctx: OperationContext, data: NoIn) -> dict:
    """Counts the online payments whose receipt is left to print, the number the notice centre shows; the payments
    themselves are in redsys.payment.list."""
    return {"count": Payment.objects.filter(receipt_pending=True).count()}
