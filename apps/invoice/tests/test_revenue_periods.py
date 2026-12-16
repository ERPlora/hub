"""The periods of the revenue report, and a given month or year, resolved on the business's day: where each starts and
ends, the last day counted so far, and the same stretch of the period before it, to compare with."""

import datetime as dt

import pytest
from django.utils import translation
from live.errors import InvalidPayload

from apps.invoice.revenue_periods import INVALID_RANGE, NOT_STARTED, resolve

D = dt.date


def stretches(resolved) -> tuple:
    return (
        resolved.start,
        resolved.end,
        resolved.up_to,
        resolved.previous_start,
        resolved.previous_end,
        resolved.previous_up_to,
    )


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
    assert stretches(resolve(period, today)) == expected


@pytest.mark.parametrize(
    ("period", "today", "expected"),
    [
        # October, finished: whole, against the whole of September.
        ("2026-10", D(2026, 12, 18), (D(2026, 10, 1), D(2026, 10, 31), D(2026, 10, 31), D(2026, 9, 1), D(2026, 9, 30), D(2026, 9, 30))),
        # The month under way runs up to today, against the same days of the month before.
        ("2026-12", D(2026, 12, 18), (D(2026, 12, 1), D(2026, 12, 31), D(2026, 12, 18), D(2026, 11, 1), D(2026, 11, 30), D(2026, 11, 18))),
        # A month of another year.
        ("2025-10", D(2026, 12, 18), (D(2025, 10, 1), D(2025, 10, 31), D(2025, 10, 31), D(2025, 9, 1), D(2025, 9, 30), D(2025, 9, 30))),
        # January's month before is December of the year before.
        ("2026-01", D(2026, 12, 18), (D(2026, 1, 1), D(2026, 1, 31), D(2026, 1, 31), D(2025, 12, 1), D(2025, 12, 31), D(2025, 12, 31))),
        # A finished year, whole, against the whole year before.
        ("2025", D(2026, 12, 18), (D(2025, 1, 1), D(2025, 12, 31), D(2025, 12, 31), D(2024, 1, 1), D(2024, 12, 31), D(2024, 12, 31))),
        # The year under way runs up to today, against the same days of the year before.
        ("2026", D(2026, 12, 18), (D(2026, 1, 1), D(2026, 12, 31), D(2026, 12, 18), D(2025, 1, 1), D(2025, 12, 31), D(2025, 12, 18))),
    ],
)
def test_a_given_month_or_year_is_resolved_on_the_business_day(period, today, expected):
    assert stretches(resolve(period, today)) == expected


@pytest.mark.parametrize(
    ("period", "today", "expected"),
    [
        # The first quarter, finished: whole, against the whole last quarter of the year before.
        ("2026-Q1", D(2026, 12, 18), (D(2026, 1, 1), D(2026, 3, 31), D(2026, 3, 31), D(2025, 10, 1), D(2025, 12, 31), D(2025, 12, 31))),
        # The quarter under way runs up to today, against the same days of the quarter before.
        ("2026-Q4", D(2026, 12, 18), (D(2026, 10, 1), D(2026, 12, 31), D(2026, 12, 18), D(2026, 7, 1), D(2026, 9, 30), D(2026, 9, 18))),
        ("2025-Q3", D(2026, 12, 18), (D(2025, 7, 1), D(2025, 9, 30), D(2025, 9, 30), D(2025, 4, 1), D(2025, 6, 30), D(2025, 6, 30))),
        # The first half's half before is the second of the year before.
        ("2026-H1", D(2026, 12, 18), (D(2026, 1, 1), D(2026, 6, 30), D(2026, 6, 30), D(2025, 7, 1), D(2025, 12, 31), D(2025, 12, 31))),
        ("2026-H2", D(2026, 12, 18), (D(2026, 7, 1), D(2026, 12, 31), D(2026, 12, 18), D(2026, 1, 1), D(2026, 6, 30), D(2026, 6, 18))),
        ("2025-H2", D(2026, 12, 18), (D(2025, 7, 1), D(2025, 12, 31), D(2025, 12, 31), D(2025, 1, 1), D(2025, 6, 30), D(2025, 6, 30))),
    ],
)
def test_a_given_quarter_or_half_is_resolved_on_the_business_day(period, today, expected):
    assert stretches(resolve(period, today)) == expected


@pytest.mark.parametrize(
    ("period", "today", "expected"),
    [
        # A fiscal year from July to June, finished: whole, against the same number of days just before it.
        ("2025-07-01/2026-06-30", D(2026, 12, 18), (D(2025, 7, 1), D(2026, 6, 30), D(2026, 6, 30), D(2024, 7, 1), D(2025, 6, 30), D(2025, 6, 30))),
        # Two months under way: up to today, against as many days into the 62 days before.
        ("2026-12-01/2027-01-31", D(2026, 12, 18), (D(2026, 12, 1), D(2027, 1, 31), D(2026, 12, 18), D(2026, 9, 30), D(2026, 11, 30), D(2026, 10, 17))),
        # Any days, not whole months.
        ("2026-03-10/2026-03-20", D(2026, 12, 18), (D(2026, 3, 10), D(2026, 3, 20), D(2026, 3, 20), D(2026, 2, 27), D(2026, 3, 9), D(2026, 3, 9))),
        # A single day, against the day before.
        ("2026-12-18/2026-12-18", D(2026, 12, 18), (D(2026, 12, 18), D(2026, 12, 18), D(2026, 12, 18), D(2026, 12, 17), D(2026, 12, 17), D(2026, 12, 17))),
    ],
)
def test_a_range_of_dates_is_resolved_against_the_same_days_just_before(period, today, expected):
    assert stretches(resolve(period, today)) == expected


def test_a_range_that_has_not_started_is_refused():
    with translation.override("en"), pytest.raises(InvalidPayload) as refused:
        resolve("2026-12-01/2027-06-30", D(2026, 11, 30))
    assert refused.value.code == NOT_STARTED
    assert refused.value.fields == {"period": "That period has not started yet."}


@pytest.mark.parametrize("period", ["2026-06-30/2026-01-01", "2026-02-30/2026-03-31", "2026-01-01/2026-04-31"])
def test_a_range_that_ends_before_it_starts_or_has_a_day_that_does_not_exist_is_refused(period):
    with translation.override("en"), pytest.raises(InvalidPayload) as refused:
        resolve(period, D(2026, 12, 18))
    assert refused.value.code == INVALID_RANGE == "invoice.revenue_invalid_range"
    assert refused.value.fields == {"period": "That range of dates is not valid."}
    with translation.override("es"), pytest.raises(InvalidPayload) as refused:
        resolve(period, D(2026, 12, 18))
    assert refused.value.fields == {"period": "Ese rango de fechas no es válido."}


@pytest.mark.parametrize("period", ["2027", "2027-01", "2026-12", "2027-Q1", "2027-H1"])
def test_a_period_that_has_not_started_is_refused(period):
    with translation.override("en"), pytest.raises(InvalidPayload) as refused:
        resolve(period, D(2026, 11, 30))
    assert refused.value.code == NOT_STARTED == "invoice.revenue_not_started"
    assert refused.value.fields == {"period": "That period has not started yet."}


@pytest.mark.parametrize(
    "period",
    ["next_week", "2026-13", "2026-1", "1999", "26-10", "2026-Q5", "2026-Q0", "2026-H3", "2026Q1", "2026-S1", "2026-01-01/2026-02", "2026-01-01-2026-02-01"],
)
def test_an_unknown_period_is_refused(period):
    with pytest.raises(ValueError, match=period):
        resolve(period, D(2026, 12, 18))


def test_every_period_has_the_name_its_screen_gives_it():
    from apps.invoice.revenue_periods import PERIOD_NAMES, PERIODS

    assert [code for code, _ in PERIOD_NAMES] == list(PERIODS)
    with translation.override("es"):
        assert [str(name) for _, name in PERIOD_NAMES] == ["Este mes", "Mes pasado", "Este trimestre", "Este año"]
