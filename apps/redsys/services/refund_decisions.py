"""What a person does with a refund Redsys has not made, one refund at a time, as Redsys's portal lists them: a payment
may have more than one, and only some may be made there. «Retry» asks Redsys for it again, once; «Mark as returned»
records it as done, with who and when, and asks nothing. Its payment's row is locked first, so two people at once settle
it once."""

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation
from live.outbox import record_event

from apps.redsys import events
from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Payment, Refund
from apps.redsys.queries.refunds import unsettled
from apps.redsys.schemas.refunds import RefundRefIn, SettledOut
from apps.redsys.services.refund_sending import ask_after_commit, said, settle
from base.models.access import ACTOR_MAX_LENGTH
from base.queries.people import actor_name

ALREADY_SETTLED = _("This refund is already settled.")
REFUND_NOT_FOUND = _("That refund does not exist.")


def _to_settle(data: RefundRefIn) -> tuple[Payment, Refund]:
    """The refund's payment, locked, and the refund if it is left to settle; refused when it is not."""
    payment = Payment.objects.select_for_update(of=("self",)).filter(refunds__pk=data.id).first()
    if payment is None:
        raise NotFound(str(REFUND_NOT_FOUND), code="redsys.refund_not_found")
    refund = unsettled(payment.refunds.filter(pk=data.id)).first()
    if refund is None:
        raise Conflict(str(ALREADY_SETTLED), code="redsys.refund_settled")
    return payment, refund


@operation(
    "redsys.refund.retry",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=RefundRefIn,
    output=SettledOut,
    ai={
        "description": "Not an assistant tool yet: asks Redsys again, once, for a refund of an online payment that "
        "Redsys refused or did not answer. It moves money back to a card: an automation never runs it.",
        "risk": "high",
    },
)
def retry(ctx: OperationContext, data: RefundRefIn) -> dict:
    payment, refund = _to_settle(data)
    refund.status, refund.sent_at = Refund.Status.PENDING, timezone.now()
    refund.save(update_fields=["status", "sent_at"])
    ask_after_commit(ctx, refund)
    return {"id": payment.id, "status": payment.status}


@operation(
    "redsys.refund.mark_done",
    kind="command",
    permission=CHANGE_PAYMENT,
    input=RefundRefIn,
    output=SettledOut,
    ai={
        "description": "Not an assistant tool yet: marks as returned a refund of an online payment that Redsys did not "
        "make here but is made in its portal. It says money went back to a card: an automation never runs it.",
        "risk": "high",
    },
)
def mark_done(ctx: OperationContext, data: RefundRefIn) -> dict:
    payment, refund = _to_settle(data)
    refund.status, refund.resolved_at = Refund.Status.DONE, timezone.now()
    refund.resolved_by = actor_name(ctx.actor)[:ACTOR_MAX_LENGTH]
    refund.save(update_fields=["status", "resolved_by", "resolved_at"])
    record_event(ctx, events.REFUND_DONE, said(refund))
    settle(payment)
    return {"id": payment.id, "status": payment.status}
