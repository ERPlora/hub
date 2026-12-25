"""The late tips: those of a sale recorded once the split of their day is approved. The customer has already paid
them, so they are kept: out of what was fixed and owed to whoever they belong to, until the day is reopened and shared
again with them in it."""

import datetime as dt
from collections.abc import Sequence
from uuid import UUID

from django.db.models import Exists, F, OuterRef, QuerySet, Subquery

from apps.tip.models import Payout, Pool, Tip
from apps.tip.queries.days import split_day, split_day_expression


def late(tips: QuerySet[Tip]) -> QuerySet[Tip]:
    """Those of ``tips`` recorded after the split of their day was approved."""
    approved_at = Pool.objects.filter(day=OuterRef("goes_to")).values("created_at")
    return tips.annotate(goes_to=split_day_expression(), approved_at=Subquery(approved_at)).filter(
        created_at__gt=F("approved_at")
    )


def late_of(day: dt.date) -> QuerySet[Tip]:
    """The active late tips of ``day``."""
    return late(Tip.objects.filter(status=Tip.Status.ACTIVE)).filter(goes_to=day)


def late_paid(day: dt.date) -> bool:
    """Whoever a late tip of ``day`` belongs to was paid since it was recorded."""
    since = Payout.objects.filter(member_id=OuterRef("member_id"), created_at__gt=OuterRef("created_at"))
    return late_of(day).filter(Exists(since)).exists()


def shared_out(tips: Sequence[Tip]) -> set[UUID]:
    """Those of ``tips`` in the approved split of their day: they do not change until the day is reopened."""
    days = {tip.id: split_day(tip) for tip in tips}
    approved_at = dict(Pool.objects.filter(day__in=set(days.values())).values_list("day", "created_at"))
    return {tip.id for tip in tips if (at := approved_at.get(days[tip.id])) and tip.created_at <= at}
