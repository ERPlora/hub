"""The business day of a tip, on the business's clock: what the report and the split count as one day."""

import datetime as dt

from django.db.models import QuerySet
from django.utils import timezone

from apps.tip.models import Tip
from base.business import business_zone


def day_start(day: dt.date) -> dt.datetime:
    return dt.datetime.combine(day, dt.time.min, tzinfo=business_zone())


def business_today() -> dt.date:
    return timezone.localdate(timezone=business_zone())


def day_of(moment: dt.datetime) -> dt.date:
    """The business day ``moment`` falls on, on the business's clock."""
    return timezone.localtime(moment, business_zone()).date()


def active_tips(first: dt.date, last: dt.date) -> QuerySet[Tip]:
    """The active tips recorded from the business day ``first`` to ``last``, both included."""
    return Tip.objects.filter(
        status=Tip.Status.ACTIVE,
        created_at__gte=day_start(first),
        created_at__lt=day_start(last + dt.timedelta(days=1)),
    )
