"""Asking Redsys for a payment's money back, never inside a transaction: the refund is kept with its event in the
transaction that decides it, and once that one committed it is taken (``redsys.refund.claim``: from ``pending`` to
``sending`` in one statement, so only one ask takes it), asked of Redsys with no transaction open, in a thread of the
process's own (``base.outbound``), and what Redsys answered is kept in a transaction of its own
(``redsys.refund.record``). Nothing asks again by itself: a person does, from the refunds left to settle."""

from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, Scope, system_context
from live.operations import get, operation
from live.outbox import record_event

from apps.redsys import events, refund_call, signing_key
from apps.redsys.models import Payment, Refund
from apps.redsys.queries.settings import current_settings
from apps.redsys.schemas.refunds import ClaimOut, RecordIn, RecordOut, RefundRefIn
from base import outbound

#: Only the platform runs them: no role of the business holds it.
SYSTEM = "system.redsys"
CLAIM = "redsys.refund.claim"
RECORD = "redsys.refund.record"


def owed(ctx: OperationContext, payment: Payment, amount: int, reason: str, *, sale_refund_id: UUID | None = None) -> Refund:
    """``amount`` cents of ``payment`` to give back to its card, announced and asked of Redsys once this transaction
    committed."""
    refund = Refund.objects.create(payment=payment, amount=amount, reason=reason, sale_refund_id=sale_refund_id)
    payment.status = Payment.Status.REFUND_PENDING
    payment.save(update_fields=["status"])
    record_event(ctx, events.REFUND_REQUESTED, said(refund))
    ask_after_commit(ctx, refund)
    return refund


def said(refund: Refund) -> dict:
    """What an event of ``refund`` tells: the refund, its payment and the amount."""
    return {"id": str(refund.id), "payment_id": str(refund.payment_id), "amount": refund.amount}


def ask_after_commit(ctx: OperationContext, refund: Refund) -> None:
    outbound.after_commit(send, ctx.scope, refund.id)


def settle(payment: Payment) -> None:
    """``payment`` as its refunds leave it: one still to make leaves it pending; all made, returned whole or in part."""
    refunds = list(payment.refunds.all())
    if any(refund.status != Refund.Status.DONE for refund in refunds):
        payment.status = Payment.Status.REFUND_PENDING
    elif sum(refund.amount for refund in refunds) >= payment.amount:
        payment.status = Payment.Status.REFUNDED
    else:
        payment.status = Payment.Status.PARTLY_REFUNDED
    payment.save(update_fields=["status"])


def send(scope: Scope, refund_id: UUID) -> None:
    """Ask Redsys for the refund ``refund_id`` of ``scope``'s business, if nobody else took it."""
    system = system_context(scope)
    claimed = get(CLAIM)(system, RefundRefIn(id=refund_id))
    if not claimed.claimed:
        return
    key = signing_key.of(current_settings())
    outbound.release()  # Redsys is waited for with no connection held
    answer = refund_call.ask(claimed, key)
    get(RECORD)(system, RecordIn(id=refund_id, code=answer.code, done=answer.done))


@operation(
    CLAIM,
    kind="command",
    permission=SYSTEM,
    input=RefundRefIn,
    output=ClaimOut,
    ai={"description": "System only: takes a refund to ask Redsys for it, so that nobody else asks for it."},
)
def claim(ctx: OperationContext, data: RefundRefIn) -> dict:
    taken = Refund.objects.filter(pk=data.id, status=Refund.Status.PENDING).update(
        status=Refund.Status.SENDING, sent_at=timezone.now()
    )
    if not taken:
        return {"claimed": False}
    refund = Refund.objects.select_related("payment").get(pk=data.id)
    payment = refund.payment
    return {
        "claimed": True,
        "order_number": payment.order_number,
        "amount": refund.amount,
        "merchant_code": payment.merchant_code,
        "terminal": payment.terminal,
        "environment": payment.environment,
    }


@operation(
    RECORD,
    kind="command",
    permission=SYSTEM,
    input=RecordIn,
    output=RecordOut,
    ai={"description": "System only: keeps what Redsys answered to a refund asked of it."},
)
def record(ctx: OperationContext, data: RecordIn) -> dict:
    payment = Payment.objects.select_for_update(of=("self",)).get(refunds__pk=data.id)
    refund = payment.refunds.get(pk=data.id)
    if refund.status != Refund.Status.SENDING:
        # Settled meanwhile by a person: what they decided stands.
        return {"id": refund.id, "status": refund.status}
    refund.status = Refund.Status.DONE if data.done else Refund.Status.FAILED
    refund.response_code = data.code
    refund.save(update_fields=["status", "response_code"])
    record_event(ctx, events.REFUND_DONE if data.done else events.REFUND_FAILED, said(refund))
    settle(payment)
    return {"id": refund.id, "status": refund.status}
