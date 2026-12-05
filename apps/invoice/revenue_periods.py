"""The periods of the revenue report (INVOICE-F44, INVOICE-F45), relative to the business's day so a panel declared once
always reads the right month: where a period starts and ends, the last day counted so far and the same stretch of the
period before it."""

import calendar
import datetime as dt
from dataclasses import dataclass
from typing import Literal, get_args

from django.utils.translation import gettext_lazy as _

RevenuePeriod = Literal["this_month", "last_month", "this_quarter", "this_year"]
PERIODS: tuple[str, ...] = get_args(RevenuePeriod)
#: Each period as the report's selector names it, so the assistant says the name and never the code.
PERIOD_NAMES = (
    ("this_month", _("This month")),
    ("last_month", _("Last month")),
    ("this_quarter", _("This quarter")),
    ("this_year", _("This year")),
)

#: How many months each period spans, which is also how far back the period before it starts.
_MONTHS = {"this_month": 1, "last_month": 1, "this_quarter": 3, "this_year": 12}


@dataclass(frozen=True)
class Resolved:
    start: dt.date
    end: dt.date
    up_to: dt.date
    previous_start: dt.date
    previous_end: dt.date
    previous_up_to: dt.date


def months_back(day: dt.date, months: int) -> dt.date:
    """``day`` that many months earlier; a day the month does not have becomes its last."""
    index = day.year * 12 + day.month - 1 - months
    year, month = divmod(index, 12)
    month += 1
    return dt.date(year, month, min(day.day, calendar.monthrange(year, month)[1]))


def _start(period: str, today: dt.date) -> dt.date:
    if period == "this_year":
        return dt.date(today.year, 1, 1)
    if period == "this_quarter":
        return dt.date(today.year, (today.month - 1) // 3 * 3 + 1, 1)
    first = today.replace(day=1)
    return months_back(first, 1) if period == "last_month" else first


def resolve(period: str, today: dt.date) -> Resolved:
    """``period`` as of the business's ``today``; a finished period is counted whole."""
    if period not in _MONTHS:
        raise ValueError(f"unknown revenue period: {period}")
    months = _MONTHS[period]
    start = _start(period, today)
    end = months_back(start, -months) - dt.timedelta(days=1)
    up_to = min(today, end)
    previous_start = months_back(start, months)
    previous_end = start - dt.timedelta(days=1)
    previous_up_to = previous_end if up_to == end else min(months_back(up_to, months), previous_end)
    return Resolved(start, end, up_to, previous_start, previous_end, previous_up_to)
