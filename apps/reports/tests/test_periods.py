"""A report's period as the days it covers: relative periods follow the day it is calculated, on the business's
clock, and the week starts on Monday."""

import datetime as dt

import pytest

from apps.reports import periods

# A Wednesday.
TODAY = dt.date(2026, 12, 2)


def days(start: str, end: str) -> tuple[dt.date, dt.date]:
    return dt.date.fromisoformat(start), dt.date.fromisoformat(end)


@pytest.mark.parametrize(
    ("period", "expected"),
    [
        ("today", days("2026-12-02", "2026-12-02")),
        ("yesterday", days("2026-12-01", "2026-12-01")),
        ("last_7_days", days("2026-11-26", "2026-12-02")),
        ("last_30_days", days("2026-11-03", "2026-12-02")),
        ("this_week", days("2026-11-30", "2026-12-02")),
        ("last_week", days("2026-11-23", "2026-11-29")),
        ("this_month", days("2026-12-01", "2026-12-02")),
        ("last_month", days("2026-11-01", "2026-11-30")),
        ("this_year", days("2026-01-01", "2026-12-02")),
        ("last_year", days("2025-01-01", "2025-12-31")),
    ],
)
def test_a_relative_period_is_the_days_it_names_up_to_today(period, expected):
    assert periods.resolve(period, None, None, today=TODAY) == expected


def test_last_month_in_january_is_december_of_the_year_before():
    assert periods.resolve("last_month", None, None, today=dt.date(2027, 1, 15)) == days("2026-12-01", "2026-12-31")


def test_a_custom_period_is_its_own_days_and_no_period_is_the_whole_time():
    start, end = days("2026-10-05", "2026-10-11")
    assert periods.resolve("custom", start, end, today=TODAY) == (start, end)
    assert periods.resolve("", None, None, today=TODAY) == (None, None)


def test_today_is_the_businesss_day_not_the_servers(monkeypatch):
    # 23:30 in UTC on the 1st is already the 2nd in Madrid in winter (UTC+1).
    monkeypatch.setattr(periods, "now", lambda: dt.datetime(2026, 12, 1, 23, 30, tzinfo=dt.UTC))
    assert periods.today(zone=dt.timezone(dt.timedelta(hours=1))) == dt.date(2026, 12, 2)
