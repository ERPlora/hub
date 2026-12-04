"""What a person does with the refunds of a payment that Redsys has not made: «Retry» asks Redsys for the same refunds
again, once each; «Mark as returned» records them as done, with who and when, after checking Redsys's portal, and
asks nothing. The payment's row is locked first, so two people at once settle them once."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Payment, Refund
from apps.redsys.queries.payments import PAYMENT_NOT_FOUND
from apps.redsys.queries.refunds import unsettled
from apps.redsys.schemas.refunds import PaymentRefIn, SettledOut
from apps.redsys.services.refund_sending import ask_after_commit, said, settle
from base.models.access import ACTOR_MAX_LENGTH
from base.queries.people import actor_name

ALREADY_SETTLED = _("This refund is already settled.")


def _to_settle(data: PaymentRefIn) -> tuple[Payment, list[Refund]]:
    """The payment, locked, and its refunds left to settle; refused when none is."""
    payment = Payment.objects.select_for_update().filter(pk=data.id).first()
    if payment is None:
        raise NotFound(str(PAYMENT_NOT_FOUND), code="redsys.payment_not_found")
    refunds = list(unsettled(payment.refunds.all()))
    if not refunds:
        raise Conflict(str(ALREADY_SETTLED), code="redsys.refund_settled")
    return payment, refunds


@operation(
    "redsys.refund.retry",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=PaymentRefIn,
    output=SettledOut,
    ai={
        "description": "Not an assistant tool yet: asks Redsys again for the refund of an online payment that Redsys "
        "refused or did not answer, once. It moves money back to a card: an automation never runs it.",
        "risk": "high",
    },
)
def retry(ctx: OperationContext, data: PaymentRefIn) -> dict:
    payment, refunds = _to_settle(data)
    for refund in refunds:
        refund.status, refund.sent_at = Refund.Status.PENDING, timezone.now()
        refund.save(update_fields=["status", "sent_at"])
        ask_after_commit(ctx, refund)
    return {"id": payment.id, "status": payment.status}


@operation(
    "redsys.refund.mark_done",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=PaymentRefIn,
    output=SettledOut,
    ai={
        "description": "Not an assistant tool yet: marks as returned the refunds of an online payment that Redsys did "
        "not make here but are made in its portal. It says money went back to a card: an automation never runs it.",
        "risk": "high",
    },
)
def mark_done(ctx: OperationContext, data: PaymentRefIn) -> dict:
    payment, refunds = _to_settle(data)
    who, now = actor_name(ctx.actor)[:ACTOR_MAX_LENGTH], timezone.now()
    for refund in refunds:
        refund.status, refund.resolved_by, refund.resolved_at = Refund.Status.DONE, who, now
        refund.save(update_fields=["status", "resolved_by", "resolved_at"])
        record_event(ctx, events.REFUND_DONE, said(refund))
    settle(payment)
    return {"id": payment.id, "status": payment.status}
