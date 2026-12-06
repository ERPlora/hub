"""The periods of the revenue report (INVOICE-F44, INVOICE-F45), relative to the business's day so a panel declared once
always reads the right month, and a given month, quarter, half or year (INVOICE-F46): where a period starts and ends, the
last day counted so far and the same stretch of the period before it."""

import calendar
import datetime as dt
import re
from dataclasses import dataclass
from typing import Literal, get_args

from django.utils.translation import gettext_lazy as _
from live.errors import InvalidPayload

RevenuePeriod = Literal["this_month", "last_month", "this_quarter", "this_year"]
PERIODS: tuple[str, ...] = get_args(RevenuePeriod)
#: Each period as the report's selector names it, so the assistant says the name and never the code.
PERIOD_NAMES = (
    ("this_month", _("This month")),
    ("last_month", _("Last month")),
    ("this_quarter", _("This quarter")),
    ("this_year", _("This year")),
)

#: A given month («2026-10»), quarter («2026-Q1»), half («2026-H2») or year («2025»), asked instead of one of the
#: report's periods.
GIVEN = r"^2\d{3}(-(0[1-9]|1[0-2]|Q[1-4]|H[12]))?$"
#: A period asked that has not started yet on the business's calendar: it has nothing to count.
NOT_STARTED = "invoice.revenue_not_started"
#: How many months each period spans, which is also how far back the period before it starts.
_MONTHS = {"this_month": 1, "last_month": 1, "this_quarter": 3, "this_year": 12}
#: How many months a given quarter («Q») or half («H») spans.
_SPANS = {"Q": 3, "H": 6}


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
    """``period`` as of the business's ``today``: one of the report's, or a given month, quarter, half or year, compared
    with the one before; a finished period is counted whole."""
    if period in _MONTHS:
        return _spanning(_start(period, today), _MONTHS[period], today)
    if not re.match(GIVEN, period):
        raise ValueError(f"unknown revenue period: {period}")
    year, _dash, part = period.partition("-")
    first_month, months = _given(part)
    start = dt.date(int(year), first_month, 1)
    if start > today:
        message = str(_("That period has not started yet."))
        raise InvalidPayload(message, code=NOT_STARTED, fields={"period": message})
    return _spanning(start, months, today)


def _given(part: str) -> tuple[int, int]:
    """The first month and how many months a given period spans, from what follows its year: a month, a quarter, a
    half or nothing, the whole year."""
    if not part:
        return 1, 12
    if part[0] in _SPANS:
        months = _SPANS[part[0]]
        return (int(part[1]) - 1) * months + 1, months
    return int(part), 1


def _spanning(start: dt.date, months: int, today: dt.date) -> Resolved:
    end = months_back(start, -months) - dt.timedelta(days=1)
    up_to = min(today, end)
    previous_start = months_back(start, months)
    previous_end = start - dt.timedelta(days=1)
    previous_up_to = previous_end if up_to == end else min(months_back(up_to, months), previous_end)
    return Resolved(start, end, up_to, previous_start, previous_end, previous_up_to)
