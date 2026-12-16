"""The periods of the revenue report (INVOICE-F44, INVOICE-F45), relative to the business's day so a panel declared once
always reads the right month, a given month, quarter, half or year (INVOICE-F46) and any range of dates: where a period
starts and ends, the last day counted so far and the same stretch of the period before it."""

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
#: Any range of dates, its first and its last day as an ISO 8601 interval («2025-07-01/2026-06-30»).
RANGE = r"^2\d{3}-\d{2}-\d{2}/2\d{3}-\d{2}-\d{2}$"
#: A period asked that has not started yet on the business's calendar: it has nothing to count.
NOT_STARTED = "invoice.revenue_not_started"
#: A range of dates that ends before it starts, or with a day the calendar does not have.
INVALID_RANGE = "invoice.revenue_invalid_range"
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
    with the one before, or a range of dates, compared with the same number of days just before it; a finished period is
    counted whole."""
    if period in _MONTHS:
        return _spanning(_start(period, today), _MONTHS[period], today)
    if re.match(RANGE, period):
        return _ranged(period, today)
    if not re.match(GIVEN, period):
        raise ValueError(f"unknown revenue period: {period}")
    year, _dash, part = period.partition("-")
    first_month, months = _given(part)
    start = dt.date(int(year), first_month, 1)
    _started(start, today)
    return _spanning(start, months, today)


def _started(start: dt.date, today: dt.date) -> None:
    if start > today:
        message = str(_("That period has not started yet."))
        raise InvalidPayload(message, code=NOT_STARTED, fields={"period": message})


def _days(period: str) -> tuple[dt.date, dt.date] | None:
    """The first and the last day of a range of dates; none if a day does not exist or the range ends before it starts."""
    try:
        start, end = (dt.date.fromisoformat(day) for day in period.split("/"))
    except ValueError:
        return None
    return (start, end) if start <= end else None


def _ranged(period: str, today: dt.date) -> Resolved:
    days = _days(period)
    if days is None:
        message = str(_("That range of dates is not valid."))
        raise InvalidPayload(message, code=INVALID_RANGE, fields={"period": message})
    start, end = days
    _started(start, today)
    up_to = min(today, end)
    previous_end = start - dt.timedelta(days=1)
    previous_start = previous_end - (end - start)
    return Resolved(start, end, up_to, previous_start, previous_end, previous_start + (up_to - start))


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
