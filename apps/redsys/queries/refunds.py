"""The refunds of online payments left to a person: those Redsys refused or did not answer, and those whose ask never
went out or never came back (a worker that stopped on the way). None is asked again by itself: the first ask may have
reached Redsys, and a partial refund asked twice would give back twice."""

import datetime as dt

from django.db.models import Q, QuerySet
from django.db.models.functions import Coalesce
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.redsys.apps import CHANGE_PAYMENT
from apps.redsys.models import Refund
from apps.redsys.schemas.refunds import CountOut
from apps.redsys.schemas.settings import NoIn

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
    ai=INTERNAL,
)
def count_pending(ctx: OperationContext, data: NoIn) -> dict:
    return {"count": unsettled().count()}
