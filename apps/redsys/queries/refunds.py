"""The refunds of online payments left to a person: those Redsys refused or did not answer, and those whose ask never
went out or never came back (a worker that stopped on the way). None is asked again by itself: the first ask may have
reached Redsys, and a partial refund asked twice would give back twice."""

import datetime as dt

from django.db.models import Q, QuerySet
from django.db.models.functions import Coalesce
from django.utils import timezone
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import operation

from apps.redsys.apps import CHANGE_PAYMENT, VIEW_PAYMENT
from apps.redsys.models import Refund
from apps.redsys.schemas.refunds import CountOut, RefundOut, SettleIn
from apps.redsys.schemas.settings import NoIn

REFUND_NOT_FOUND = _("That refund does not exist.")

#: How long an ask may be on its way: Redsys answers within the call's 30 s, or not at all.
STUCK_AFTER = dt.timedelta(minutes=2)
ON_ITS_WAY = (Refund.Status.PENDING, Refund.Status.SENDING)


def unsettled(refunds: QuerySet[Refund] | None = None) -> QuerySet[Refund]:
    """Of ``refunds`` (every one, by default), those a person settles: refused or unanswered, or on their way for
    longer than an answer takes, by when they were last asked for (sent, or kept if never sent)."""
    rows = Refund.objects.all() if refunds is None else refunds
    lost = Q(status__in=ON_ITS_WAY, asked_at__lt=timezone.now() - STUCK_AFTER)
    return rows.alias(asked_at=Coalesce("sent_at", "created_at")).filter(Q(status=Refund.Status.FAILED) | lost)


@operation(
    "redsys.refund.count_pending",
    kind="query",
    permission=CHANGE_PAYMENT,
    input=NoIn,
    output=CountOut,
    expose_api=True,
    not_for_models="system",
)
def count_pending(ctx: OperationContext, data: NoIn) -> dict:
    """Counts the refunds of online payments left to a person: those Redsys refused or did not answer, and those on
    their way for longer than two minutes.

    None is asked again by itself; each is settled with redsys.refund.retry or redsys.refund.mark_done."""
    return {"count": unsettled().count()}


def not_found() -> NotFound:
    return NotFound(str(REFUND_NOT_FOUND), code="redsys.refund_not_found")


@operation(
    "redsys.refund.get",
    kind="query",
    permission=VIEW_PAYMENT,
    input=SettleIn,
    output=RefundOut,
    expose_api=True,
    # What names a refund on the assistant's card: its payment may have more than one.
    not_for_models="system",
)
def get_refund(ctx: OperationContext, data: SettleIn) -> dict:
    """Reads one refund of an online payment by its id: its amount, why and how it is, what Redsys answered, and its
    payment's check and order number.

    A payment may have several refunds; redsys.payment.get lists them with their payment."""
    refund = Refund.objects.select_related("payment").filter(pk=data.id).first()
    if refund is None:
        raise not_found()
    payment = refund.payment
    return {
        "id": refund.id,
        "payment_id": payment.id,
        "title": payment.title,
        "order_number": payment.order_number,
        "amount": refund.amount,
        "reason": refund.reason,
        "status": refund.status,
        "response_code": refund.response_code,
        "created_at": refund.created_at,
        "resolved_by": refund.resolved_by,
        "resolved_at": refund.resolved_at,
    }
