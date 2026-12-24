"""What a notebook opened from a list starts with: the list's days, wherever its screen takes them from, are the report's
period and no filter of its data."""

import datetime as dt

import pytest

from apps.reports.models import Report

from .conftest import HUB_DB, person_ctx, run

pytestmark = HUB_DB

DECEMBER = {"date_from": "2026-12-01", "date_to": "2026-12-31"}
WHOLE = ("", None, None)
CUSTOM = ("custom", dt.date(2026, 12, 1), dt.date(2026, 12, 31))


def opened_with(ana, key: str, params: dict):
    """The notebook «Analyze» opens on the list ``key`` read with ``params``, and its data as it is kept."""
    report = run("reports.report.create", {"sources": [{"key": key, "params": params, "name": "The list"}]}, person_ctx(ana))
    [kept] = Report.objects.get(pk=report.id).sources
    return (report.period, report.period_from, report.period_to), kept


@pytest.mark.parametrize(
    ("key", "days"),
    [
        ("expense.expense.list", ("date_from", "date_to")),
        ("attendance.record.list", ("date_from", "date_to")),
        ("tip.tip.list", ("date_from", "date_to")),
        ("reservation.reservation.list", ("date_from", "date_to")),
        ("task.task.list", ("due_from", "due_to")),
        ("sale.sale.list", ("date_from", "date_to")),
        ("cash_register.session.list", ("opened_from", "opened_to")),
    ],
)
def test_the_days_of_the_list_a_notebook_is_opened_from_are_its_period_and_no_filter_of_it(ana, key, days):
    period, kept = opened_with(ana, key, {"search": "ana", **dict(zip(days, DECEMBER.values(), strict=True))})
    assert (period, kept["params"], kept["dates"]) == (CUSTOM, {"search": "ana"}, list(days))
    period, kept = opened_with(ana, key, {})
    assert (period, kept["params"], kept["dates"]) == (WHOLE, {}, list(days))


def test_a_range_open_at_one_end_stays_a_filter_of_all_time(ana):
    period, kept = opened_with(ana, "expense.expense.list", {"date_to": "2026-12-31"})
    assert (period, kept["params"]) == (WHOLE, {"date_to": "2026-12-31"})


def test_a_list_that_cannot_be_read_without_its_days_keeps_them_and_says_which_they_are(ana):
    period, kept = opened_with(ana, "appointment.appointment.list", {**DECEMBER, "status": "confirmed"})
    assert (period, kept["params"]) == (CUSTOM, {**DECEMBER, "status": "confirmed"})
    [source] = run("reports.report.detail", {"id": str(Report.objects.get().pk)}, person_ctx(ana)).sources
    assert source.dates == ["date_from", "date_to"]


def test_a_list_without_days_leaves_the_period_as_a_new_notebook_has_it(ana):
    period, kept = opened_with(ana, "inventory.category.list", {"search": "Dr"})
    assert (period, kept["params"], kept["dates"]) == (("this_month", None, None), {"search": "Dr"}, None)


def test_a_range_of_moments_is_a_filter_of_the_list_and_never_its_days(ana):
    since = {"created_from": "2026-12-01T00:00:00+00:00", "created_to": "2026-12-31T23:59:59+00:00"}
    period, kept = opened_with(ana, "inventory.movement.list", since)
    assert (period, kept["params"], kept["dates"]) == (("this_month", None, None), since, None)


def test_a_period_given_stays_and_so_do_the_filters_of_the_list(ana):
    opened = {"sources": [{"key": "expense.expense.list", "params": DECEMBER}], "period": "today"}
    report = run("reports.report.create", opened, person_ctx(ana))
    assert (report.period, report.sources[0].params) == ("today", DECEMBER)
