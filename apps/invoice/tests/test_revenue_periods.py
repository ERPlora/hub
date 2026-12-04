"""The periods of the revenue report, resolved on the business's day: where each starts and ends, the last day counted
so far, and the same stretch of the period before it, to compare with."""

import datetime as dt

import pytest

from apps.invoice.revenue_periods import resolve

D = dt.date


@pytest.mark.parametrize(
    ("period", "today", "expected"),
    [
        # A month under way: up to today, against the same days of the month before.
        ("this_month", D(2026, 12, 18), (D(2026, 12, 1), D(2026, 12, 31), D(2026, 12, 18), D(2026, 11, 1), D(2026, 11, 30), D(2026, 11, 18))),
        # The 31st has no twin in a shorter month: the stretch before ends with that month.
        ("this_month", D(2026, 3, 31), (D(2026, 3, 1), D(2026, 3, 31), D(2026, 3, 31), D(2026, 2, 1), D(2026, 2, 28), D(2026, 2, 28))),
        # January's month before is December of the year before.
        ("this_month", D(2027, 1, 5), (D(2027, 1, 1), D(2027, 1, 31), D(2027, 1, 5), D(2026, 12, 1), D(2026, 12, 31), D(2026, 12, 5))),
        # A finished month is counted whole, against the whole month before it.
        ("last_month", D(2026, 12, 18), (D(2026, 11, 1), D(2026, 11, 30), D(2026, 11, 30), D(2026, 10, 1), D(2026, 10, 31), D(2026, 10, 31))),
        ("last_month", D(2026, 3, 10), (D(2026, 2, 1), D(2026, 2, 28), D(2026, 2, 28), D(2026, 1, 1), D(2026, 1, 31), D(2026, 1, 31))),
        ("this_quarter", D(2026, 12, 18), (D(2026, 10, 1), D(2026, 12, 31), D(2026, 12, 18), D(2026, 7, 1), D(2026, 9, 30), D(2026, 9, 18))),
        ("this_quarter", D(2026, 2, 3), (D(2026, 1, 1), D(2026, 3, 31), D(2026, 2, 3), D(2025, 10, 1), D(2025, 12, 31), D(2025, 11, 3))),
        ("this_year", D(2026, 12, 18), (D(2026, 1, 1), D(2026, 12, 31), D(2026, 12, 18), D(2025, 1, 1), D(2025, 12, 31), D(2025, 12, 18))),
        # 29 February has no twin the year before.
        ("this_year", D(2028, 2, 29), (D(2028, 1, 1), D(2028, 12, 31), D(2028, 2, 29), D(2027, 1, 1), D(2027, 12, 31), D(2027, 2, 28))),
    ],
)
def test_a_period_is_resolved_on_the_business_day(period, today, expected):
    resolved = resolve(period, today)
    assert (
        resolved.start,
        resolved.end,
        resolved.up_to,
        resolved.previous_start,
        resolved.previous_end,
        resolved.previous_up_to,
    ) == expected


def test_an_unknown_period_is_refused():
    with pytest.raises(ValueError, match="next_week"):
        resolve("next_week", D(2026, 12, 18))


def test_every_period_has_the_name_its_screen_gives_it():
    from django.utils import translation

    from apps.invoice.revenue_periods import PERIOD_NAMES, PERIODS

    assert [code for code, _ in PERIOD_NAMES] == list(PERIODS)
    with translation.override("es"):
        assert [str(name) for _, name in PERIOD_NAMES] == ["Este mes", "Mes pasado", "Este trimestre", "Este año"]
