"""A report's period as the days it covers. «This …» goes up to today; «last …» is the whole period before; the week
starts on Monday (ISO 8601)."""

import datetime as dt
from collections.abc import Callable

from django.utils import timezone

now: Callable[[], dt.datetime] = timezone.now


def today(zone: dt.tzinfo) -> dt.date:
    """The date it is now on ``zone``'s clock: the business's, never the server's."""
    return timezone.localtime(now(), zone).date()


def _month_start(day: dt.date) -> dt.date:
    return day.replace(day=1)


def _last_month(day: dt.date) -> tuple[dt.date, dt.date]:
    end = _month_start(day) - dt.timedelta(days=1)
    return _month_start(end), end


def _week_start(day: dt.date) -> dt.date:
    return day - dt.timedelta(days=day.weekday())


RELATIVE: dict[str, Callable[[dt.date], tuple[dt.date, dt.date]]] = {
    "today": lambda day: (day, day),
    "yesterday": lambda day: (day - dt.timedelta(days=1),) * 2,
    "last_7_days": lambda day: (day - dt.timedelta(days=6), day),
    "last_30_days": lambda day: (day - dt.timedelta(days=29), day),
    "this_week": lambda day: (_week_start(day), day),
    "last_week": lambda day: (_week_start(day) - dt.timedelta(days=7), _week_start(day) - dt.timedelta(days=1)),
    "this_month": lambda day: (_month_start(day), day),
    "last_month": _last_month,
    "this_year": lambda day: (day.replace(month=1, day=1), day),
    "last_year": lambda day: (dt.date(day.year - 1, 1, 1), dt.date(day.year - 1, 12, 31)),
}


def resolve(
    period: str, start: dt.date | None, end: dt.date | None, *, today: dt.date
) -> tuple[dt.date | None, dt.date | None]:
    """The first and last day of ``period`` on ``today``; ``custom`` is ``start`` and ``end``; no period, ``None``."""
    if period in RELATIVE:
        return RELATIVE[period](today)
    if period == "custom":
        return start, end
    return None, None
