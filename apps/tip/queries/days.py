"""The business days of a tip, on the business's clock: the one it is recorded on, which the lists and the report
count, and the one of the working day it is recorded in, whose split it goes into."""

import datetime as dt

from django.db.models import Q, QuerySet
from django.db.models.functions import Coalesce, TruncDate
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


def _recorded_on(first: dt.date, last: dt.date) -> Q:
    return Q(created_at__gte=day_start(first), created_at__lt=day_start(last + dt.timedelta(days=1)))


def active_tips(first: dt.date, last: dt.date) -> QuerySet[Tip]:
    """The active tips recorded from the business day ``first`` to ``last``, both included."""
    return Tip.objects.filter(_recorded_on(first, last), status=Tip.Status.ACTIVE)


def split_day(tip: Tip) -> dt.date:
    """The business day whose split ``tip`` goes into: that of the working day it was recorded in."""
    return tip.shift_day or day_of(tip.created_at)


def split_day_expression():
    """:func:`split_day` as the database works it out, for a query over many tips."""
    return Coalesce("shift_day", TruncDate("created_at", tzinfo=business_zone()))


def tips_of_split(day: dt.date) -> QuerySet[Tip]:
    """The active tips that go into the split of the business day ``day`` (:func:`split_day`)."""
    return Tip.objects.filter(
        (Q(shift_day__isnull=True) & _recorded_on(day, day)) | Q(shift_day=day), status=Tip.Status.ACTIVE
    )
