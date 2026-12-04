"""Redsys's notice of how a payment went, by the hub's door for signed notices. Its signature is checked before anything
of the payments is read: until then, the only row read is the settings', for the key. Then the payment it names is
locked, so the same notice twice, also at once, decides once."""

import logging

from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import INTERNAL, operation
from live.outbox import record_event
from redsys.models import Response

from apps.redsys import events, signed_notice, signing_key
from apps.redsys.apps import NOTIFY
from apps.redsys.models import Environment, Payment, Settings
from apps.redsys.queries.settings import current_settings, on_production
from apps.redsys.schemas.notices import NoticeIn, NoticeOut
from apps.redsys.services.charges import charge

logger = logging.getLogger(__name__)

NOT_THIS_BUSINESS = _("This notice is not about a payment of this business.")
#: What a notice of the bank may still decide: a payment nobody charged nor gave back. One given up for not paid is
#: charged if the bank says it authorised it after all.
UNDECIDED = frozenset({Payment.Status.UNCONFIRMED, Payment.Status.NOT_PAID})


def _refused() -> PermissionDenied:
    """One answer whatever is wrong: a notice that is not the business's learns nothing of its payments."""
    return PermissionDenied(str(NOT_THIS_BUSINESS), code="redsys.notice_refused")


def _signed(ctx: OperationContext, data: NoticeIn, settings: Settings) -> Response:
    try:
        return signed_notice.read(data.model_dump(), signing_key.of(settings))
    except signed_notice.Unsigned:
        logger.warning("A Redsys notice to business %s that its key did not sign", ctx.scope.key)
        raise _refused() from None


def _answered(payment: Payment, notice: Response) -> list[str]:
    payment.response_code = notice.response or ""
    payment.authorization_code = (notice.authorization_code or "") if notice.is_paid() else ""
    payment.answered_at = timezone.now()
    return ["response_code", "authorization_code", "answered_at"]


def _authorised(ctx: OperationContext, payment: Payment, notice: Response) -> None:
    """Charged, or a test payment where money is real: Redsys's test cards are public."""
    answered = _answered(payment, notice)
    if payment.environment == Environment.TEST and on_production():
        payment.status = Payment.Status.TEST
        payment.save(update_fields=[*answered, "status"])
        return
    payment.save(update_fields=answered)
    charge(ctx, payment)


def _declined(ctx: OperationContext, payment: Payment, notice: Response) -> None:
    answered = _answered(payment, notice)
    payment.status = Payment.Status.NOT_PAID
    payment.save(update_fields=[*answered, "status"])
    record_event(ctx, events.PAYMENT_DECLINED, {"id": str(payment.id), "order_id": str(payment.order_id)})


@operation(
    "redsys.payment.notify",
    kind="command",
    permission=NOTIFY,
    input=NoticeIn,
    output=NoticeOut,
    ai=INTERNAL,
)
def notify(ctx: OperationContext, data: NoticeIn) -> dict:
    settings = current_settings()
    notice = _signed(ctx, data, settings)
    payment = Payment.objects.select_for_update().filter(order_number=notice.order).first()
    # The key is the one of the environment chosen now: the test one is public, and must never decide a live payment.
    if payment is None or payment.environment != settings.environment or not signed_notice.is_of(notice, payment):
        logger.warning("A signed Redsys notice of order %s, not of a payment of business %s", notice.order, ctx.scope.key)
        raise _refused()
    if notice.is_paid() and payment.status in UNDECIDED:
        _authorised(ctx, payment, notice)
    elif not notice.is_paid() and payment.status == Payment.Status.UNCONFIRMED:
        _declined(ctx, payment, notice)
    return {"id": payment.id, "status": payment.status}
