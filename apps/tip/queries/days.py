"""The business days of a tip, on the business's clock: the one it is recorded on, which the lists and the report
count, and the one of the working day it is recorded in, whose split it goes into. A sale goes into a tip-out of sales
by the same working day, on the moment it was charged."""

import datetime as dt
from collections import defaultdict
from uuid import UUID

from django.db.models import Q, QuerySet
from django.db.models.functions import Coalesce, TruncDate
from django.utils import timezone
from live.context import OperationContext

from apps.sale.models.sales import Sale
from apps.sale.queries.ownership import SALES
from apps.tip.models import Tip
from base.business import business_zone

#: A working day waiting for review: its clock-out was forgotten, so when it ended is not known.
FORGOTTEN = "needs_review"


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


def _ran_at(working_day, moment: dt.datetime) -> bool:
    if working_day.status == FORGOTTEN or moment < working_day.clock_in_at:
        return False
    return working_day.clock_out_at is None or moment < working_day.clock_out_at


def day_at(working: list, member_id: UUID | None, moment: dt.datetime) -> dt.date | None:
    """The business day of the working day ``moment`` is in, among Time clock's ``working``: ``member_id``'s own or,
    outside every one of theirs, the day before ``moment``'s while one of the team's begun then still ran. ``None``: in
    no working day."""
    running = [one for one in working if _ran_at(one, moment)]
    own = next((one.work_date for one in running if one.member_id == member_id), None)
    if own is not None:
        return own
    day_before = day_of(moment) - dt.timedelta(days=1)
    return day_before if any(one.work_date == day_before for one in running) else None


def sales_of_split(platform: OperationContext, day: dt.date, working: list) -> dict[UUID, int]:
    """Each person's completed sales, their taxable base in cents, that go into the split of the business day ``day``:
    those charged in a working day begun on ``day`` (:func:`day_at`), past midnight too, and those of ``day`` charged in
    none. ``working``: Time clock's working days begun from the day before ``day`` to the day after. A sale keeps its own
    business day, which numbers it: only the split counts it so."""
    charged = SALES.counted(platform).filter(
        business_day__range=(day, day + dt.timedelta(days=1)), status=Sale.Status.COMPLETED, staff_id__isnull=False
    )
    sales = defaultdict(int)
    for staff_id, at, business_day, subtotal in charged.values_list("staff_id", "created_at", "business_day", "subtotal"):
        if (day_at(working, staff_id, at) or business_day) == day:
            sales[staff_id] += subtotal
    return dict(sales)
