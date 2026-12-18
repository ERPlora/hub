"""Time clock's working days, which a tip or a sale goes with. Time clock keeps a working day wholly on the day it began,
also when it runs past midnight (a bar closing at two), so a tip recorded or a sale charged then goes into that day's
split. Time clock is no requirement of Tips: it is asked by name, and without it a tip is of the day it is recorded on."""

import datetime as dt
from uuid import UUID

from django.utils import timezone
from live.context import OperationContext, system_context

from apps.tip.queries.days import business_today, day_at
from base.operations import answer_if_on

#: Time clock's working days, asked by name: Time clock is no requirement of Tips.
SHIFTS = "attendance.record.list"
#: How many working days each read of Time clock brings (its page's top).
SHIFTS_PAGE = 100


def working_days(ctx: OperationContext, first: dt.date, last: dt.date) -> list | None:
    """Time clock's working days begun from the business day ``first`` to ``last``, both included, in the order they
    began, as ``ctx`` may read them; ``None`` with Time clock absent, off or not theirs to read."""
    found = []
    while True:
        asked = {"date_from": first, "date_to": last, "sort": "clock_in_at", "limit": SHIFTS_PAGE, "offset": len(found)}
        page = answer_if_on(ctx, SHIFTS, asked)
        if page is None:
            return None
        found += page.rows
        if not page.rows or len(found) >= page.total:
            return found


def working_days_around(ctx: OperationContext, day: dt.date) -> list | None:
    """Time clock's working days begun from the day before ``day`` to the day after: those a sale that goes into the
    split of ``day`` (:func:`days.sales_of_split`) may have been charged in, and ``day``'s own."""
    return working_days(ctx, day - dt.timedelta(days=1), day + dt.timedelta(days=1))


def shift_day(ctx: OperationContext, member_id: UUID | None) -> dt.date | None:
    """The business day of the working day a tip recorded now goes with (:func:`days.day_at`). ``None``: no working
    day, so the tip is of the day it is recorded on."""
    today = business_today()
    working = working_days(system_context(ctx.scope), today - dt.timedelta(days=1), today)
    return None if working is None else day_at(working, member_id, timezone.now())
