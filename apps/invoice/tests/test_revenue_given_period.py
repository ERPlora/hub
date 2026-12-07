"""The revenue of a given month («2026-10») or year («2025») (INVOICE-F46), besides the report's four periods: the same
figures, on the business's calendar, compared with the month or the year before; one that has not started yet is
refused. The records are sealed in VeriFactu's testing environment and never sent: nothing here leaves the machine."""

import datetime as dt

import pytest
from django.test import Client
from live.errors import InvalidPayload, PermissionDenied
from pydantic import ValidationError

from apps.invoice.tests.conftest import HUB_DB, ISSUER, ctx_for, run
from apps.invoice.tests.manual import line, manual
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, B

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]


def noon(day: str) -> tuple[str, dt.datetime]:
    """Noon of ``day`` in Madrid, for the ``at`` fixture."""
    return ("Europe/Madrid", dt.datetime.fromisoformat(f"{day}T11:00:00+00:00"))


DEC_18 = noon("2026-12-18")
#: 23:30 of 30 November in UTC: already 00:30 of 1 December in Madrid.
MADRID_NEW_MONTH = ("Europe/Madrid", dt.datetime(2026, 11, 30, 23, 30, tzinfo=dt.UTC))


def revenue(period: str, ctx=None) -> dict:
    return run("invoice.invoice.revenue", {"period": period}, ctx).model_dump(mode="json")


def breakdown(period: str) -> dict:
    return run("invoice.invoice.revenue_breakdown", {"period": period}).model_dump(mode="json")


def issued_on(at, day: str, price: int, rate="21", ctx=None):
    """An invoice issued on ``day``, the clock on that day."""
    at(noon(day))
    return manual(ctx, issue_date=day, lines=[line(price, rate)])


def figures(answer: dict, *names: str) -> dict:
    return {name: answer[name] for name in names}


def test_october_asked_in_december_is_counted_whole_against_september(at):
    issued_on(at, "2026-09-10", 8000)
    issued_on(at, "2026-10-02", 10000)
    issued_on(at, "2026-10-15", 5000, rate="10")
    issued_on(at, "2026-11-04", 70000)
    at(DEC_18)
    answer = revenue("2026-10")
    assert figures(answer, "period", "date_from", "date_to", "up_to") == {
        "period": "2026-10",
        "date_from": "2026-10-01",
        "date_to": "2026-10-31",
        "up_to": "2026-10-31",
    }
    assert figures(answer, "base", "tax", "total", "documents") == {
        "base": 15000,
        "tax": 2100 + 500,
        "total": 12100 + 5500,
        "documents": 2,
    }
    assert len(answer["daily"]) == 31
    assert figures(answer["previous"], "date_from", "date_to", "up_to", "base") == {
        "date_from": "2026-09-01",
        "date_to": "2026-09-30",
        "up_to": "2026-09-30",
        "base": 8000,
    }
    # 15,000 against 8,000: 87.5 % up, rounded half up.
    assert answer["change"] == 88


def test_october_of_another_year_is_that_year_s(at):
    issued_on(at, "2025-10-20", 4000)
    issued_on(at, "2026-10-02", 10000)
    at(DEC_18)
    answer = revenue("2025-10")
    assert figures(answer, "date_from", "date_to", "base") == {"date_from": "2025-10-01", "date_to": "2025-10-31", "base": 4000}
    assert answer["previous"] is None
    assert answer["change"] is None


def test_last_year_is_counted_whole_against_the_year_before(at):
    issued_on(at, "2024-06-03", 20000)
    issued_on(at, "2025-02-10", 10000)
    issued_on(at, "2025-12-31", 15000)
    issued_on(at, "2026-01-02", 99900)
    at(DEC_18)
    answer = revenue("2025")
    assert figures(answer, "period", "date_from", "date_to", "up_to", "base", "documents") == {
        "period": "2025",
        "date_from": "2025-01-01",
        "date_to": "2025-12-31",
        "up_to": "2025-12-31",
        "base": 25000,
        "documents": 2,
    }
    assert len(answer["daily"]) == 365
    assert figures(answer["previous"], "date_from", "date_to", "up_to", "base") == {
        "date_from": "2024-01-01",
        "date_to": "2024-12-31",
        "up_to": "2024-12-31",
        "base": 20000,
    }
    assert answer["change"] == 25


def test_a_given_quarter_or_half_is_counted_whole_against_the_one_before(at):
    issued_on(at, "2025-11-20", 8000)
    issued_on(at, "2026-02-10", 10000)
    issued_on(at, "2026-05-04", 6000)
    issued_on(at, "2026-08-01", 70000)
    at(DEC_18)
    quarter = revenue("2026-Q1")
    assert figures(quarter, "period", "date_from", "date_to", "up_to", "base") == {
        "period": "2026-Q1",
        "date_from": "2026-01-01",
        "date_to": "2026-03-31",
        "up_to": "2026-03-31",
        "base": 10000,
    }
    assert figures(quarter["previous"], "date_from", "date_to", "base") == {"date_from": "2025-10-01", "date_to": "2025-12-31", "base": 8000}
    half = revenue("2026-H1")
    assert figures(half, "date_from", "date_to", "base") == {"date_from": "2026-01-01", "date_to": "2026-06-30", "base": 16000}
    assert figures(half["previous"], "date_from", "date_to", "base") == {"date_from": "2025-07-01", "date_to": "2025-12-31", "base": 8000}
    assert figures(revenue("2026-H2"), "date_from", "up_to", "base") == {"date_from": "2026-07-01", "up_to": "2026-12-18", "base": 70000}


def test_a_month_without_documents_is_all_zero_with_nothing_to_compare(at):
    at(DEC_18)
    answer = revenue("2026-07")
    assert figures(answer, "base", "tax", "total", "documents", "pending_amount", "previous", "change") == {
        "base": 0,
        "tax": 0,
        "total": 0,
        "documents": 0,
        "pending_amount": 0,
        "previous": None,
        "change": None,
    }
    assert answer["daily"] == [0] * 31


def test_the_month_asked_turns_on_the_business_clock_not_utc(at):
    at(MADRID_NEW_MONTH)
    run("invoice.invoice.create", {"series_code": "TICKET", "issue_date": "2026-12-01", "lines": [line(700)]})
    # In UTC it is still 30 November, and December would not have started.
    answer = revenue("2026-12")
    assert figures(answer, "date_from", "up_to", "base") == {"date_from": "2026-12-01", "up_to": "2026-12-01", "base": 700}


@pytest.mark.parametrize("period", ["2027", "2027-01"])
def test_a_month_or_a_year_that_has_not_started_is_refused(at, period):
    at(DEC_18)
    with pytest.raises(InvalidPayload) as refused:
        revenue(period)
    assert refused.value.code == "invoice.revenue_not_started"
    assert set(refused.value.fields) == {"period"}


@pytest.mark.parametrize("period", ["2026-13", "2026-1", "1999", "26-10", "october", "2026-10-01", "2026-Q5", "2026-H3"])
def test_a_period_neither_of_the_report_nor_a_month_nor_a_year_is_invalid(period):
    with pytest.raises(ValidationError):
        revenue(period)


def test_the_breakdown_of_a_given_month_is_that_month_s(at):
    issued_on(at, "2026-10-02", 10000, rate="21")
    issued_on(at, "2026-10-09", 3000, rate="10")
    issued_on(at, "2026-12-03", 50000, rate="4")
    at(DEC_18)
    answer = breakdown("2026-10")
    assert figures(answer, "period", "date_from", "date_to", "up_to") == {
        "period": "2026-10",
        "date_from": "2026-10-01",
        "date_to": "2026-10-31",
        "up_to": "2026-10-31",
    }
    assert answer["rates"] == [{"rate": "21.00", "base": 10000}, {"rate": "10.00", "base": 3000}]
    assert answer["customers"] == [{"name": "Talleres Pérez SL", "base": 13000}]
    # The twelve months end with October.
    assert answer["months"][-1] == {"month": "2026-10-01", "base": 13000}
    assert answer["months"][0]["month"] == "2025-11-01"


def test_a_business_s_month_counts_only_its_own_documents(at, hub_b):
    issued_on(at, "2026-10-02", 10000)
    with use_hub(hub_b):
        run("invoice.issuer.update", ISSUER, ctx_for(scope=B))
        manual(ctx_for(scope=B), issue_date="2026-10-02", lines=[line(77700)])
    at(DEC_18)
    assert revenue("2026-10")["base"] == 10000
    with use_hub(hub_b):
        assert revenue("2026-10", ctx_for(scope=B))["base"] == 77700


def test_whoever_does_not_see_the_business_s_totals_cannot_read_a_given_month(at):
    at(DEC_18)
    with pytest.raises(PermissionDenied):
        revenue("2026-10", ctx_for("hub_employee"))
    with pytest.raises(PermissionDenied):
        run("invoice.invoice.revenue_breakdown", {"period": "2025"}, ctx_for("hub_employee"))


def test_the_route_answers_a_given_month_and_refuses_one_not_started(at, make_user):
    issued_on(at, "2026-10-02", 10000)
    at(DEC_18)
    accountant = Client()
    accountant.force_login(make_user("gema", role="hub_accountant"))

    october = accountant.get("/api/invoice/revenue", {"period": "2026-10"}, HTTP_HOST=HOST)
    january = accountant.get("/api/invoice/revenue", {"period": "2027-01"}, HTTP_HOST=HOST)

    assert october.status_code == 200, october.content
    assert figures(october.json(), "period", "date_from", "base") == {"period": "2026-10", "date_from": "2026-10-01", "base": 10000}
    assert (january.status_code, january.json()["error"]["code"]) == (422, "invoice.revenue_not_started")


@pytest.mark.parametrize("period", ["this_month", "last_month", "this_quarter", "this_year"])
def test_the_route_still_answers_the_report_s_periods(at, make_user, period):
    at(DEC_18)
    accountant = Client()
    accountant.force_login(make_user("gema", role="hub_accountant"))

    for path in ("/api/invoice/revenue", "/api/invoice/revenue/breakdown"):
        served = accountant.get(path, {"period": period}, HTTP_HOST=HOST)
        assert served.status_code == 200, (path, served.content)
        assert served.json()["period"] == period
