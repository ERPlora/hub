"""A sale paid online that Sales refunds or voids gives its money back to the card: a refund asks Redsys for what goes
back by «Online payment», and a void for the whole payment; what goes back by another method, such as cash, is not
asked of Redsys. A sale not paid online asks nothing. The payment's row is locked first, so Sales' same notice twice,
also at once, gives back once."""

from live.context import OperationContext
from live.operations import operation

from apps.redsys.models import Payment, Refund
from apps.redsys.schemas.refunds import RequestOut, SaleBackIn
from apps.redsys.services.refund_sending import SYSTEM, owed
from base.operations import call


def _given_back(ctx: OperationContext, data: SaleBackIn) -> int:
    """What Sales' refund gives back by «Online payment»."""
    online = call(ctx, "sale.payment_method.ensure_online", {}).id
    return sum(returned.amount for returned in data.payments if returned.method_id == online)


@operation(
    "redsys.refund.request",
    kind="command",
    permission=SYSTEM,
    input=SaleBackIn,
    output=RequestOut,
    ai={"description": "System only: reaction to a sale refunded or voided in Sales, which gives back to the card "
        "what went back by «Online payment»."},
)
def request(ctx: OperationContext, data: SaleBackIn) -> dict:
    payment = Payment.objects.select_for_update().filter(sale_id=data.sale_id).first()
    if payment is None:
        return {"id": None}
    if data.refund_id is None:
        before = payment.refunds.filter(reason=Refund.Reason.VOIDED).first()
        amount, reason = payment.amount, Refund.Reason.VOIDED
    else:
        before = payment.refunds.filter(sale_refund_id=data.refund_id).first()
        amount, reason = _given_back(ctx, data), Refund.Reason.REFUNDED
    if before is not None:
        return {"id": before.id}
    if amount <= 0:
        return {"id": None}
    return {"id": owed(ctx, payment, amount, reason, sale_refund_id=data.refund_id).id}
