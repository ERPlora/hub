"""The revenue of any range of dates («2025-07-01/2026-06-30»), besides the report's periods and a given month, quarter,
half or year: the same figures, on the business's calendar, compared with the same number of days just before it. The
records are sealed in VeriFactu's testing environment and never sent: nothing here leaves the machine."""

import datetime as dt

import pytest
from django.test import Client
from live.errors import InvalidPayload
from pydantic import ValidationError

from apps.invoice.tests.conftest import HUB_DB, run
from apps.invoice.tests.manual import line, manual
from base.tenancy.tests.business import HOST

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))
FISCAL_YEAR = "2025-07-01/2026-06-30"


def issued_on(at, day: str, price: int):
    at(("Europe/Madrid", dt.datetime.fromisoformat(f"{day}T11:00:00+00:00")))
    return manual(issue_date=day, lines=[line(price, "21")])


def figures(answer: dict, *names: str) -> dict:
    return {name: answer[name] for name in names}


def test_a_fiscal_year_is_counted_whole_against_the_year_before_it(at):
    issued_on(at, "2024-07-01", 6000)
    issued_on(at, "2025-06-30", 2000)
    issued_on(at, "2025-07-01", 10000)
    issued_on(at, "2026-06-30", 5000)
    issued_on(at, "2026-07-01", 99900)
    at(DEC_18)
    answer = run("invoice.invoice.revenue", {"period": FISCAL_YEAR}).model_dump(mode="json")
    assert figures(answer, "period", "date_from", "date_to", "up_to", "base", "tax", "documents") == {
        "period": FISCAL_YEAR,
        "date_from": "2025-07-01",
        "date_to": "2026-06-30",
        "up_to": "2026-06-30",
        "base": 15000,
        "tax": 3150,
        "documents": 2,
    }
    assert len(answer["daily"]) == 365
    assert figures(answer["previous"], "date_from", "date_to", "base") == {"date_from": "2024-07-01", "date_to": "2025-06-30", "base": 8000}
    # 15,000 against 8,000: 87.5 % up, rounded half up.
    assert answer["change"] == 88


def test_the_breakdown_of_a_range_draws_the_twelve_months_up_to_its_end(at):
    issued_on(at, "2026-03-15", 10000)
    at(DEC_18)
    answer = run("invoice.invoice.revenue_breakdown", {"period": "2026-03-10/2026-04-20"}).model_dump(mode="json")
    assert figures(answer, "date_from", "date_to") == {"date_from": "2026-03-10", "date_to": "2026-04-20"}
    assert answer["customers"] == [{"name": "Talleres Pérez SL", "base": 10000}]
    assert (answer["months"][0]["month"], answer["months"][-1]["month"]) == ("2025-05-01", "2026-04-01")


def test_a_range_that_ends_before_it_starts_is_refused(at):
    at(DEC_18)
    with pytest.raises(InvalidPayload) as refused:
        run("invoice.invoice.revenue", {"period": "2026-06-30/2026-01-01"})
    assert refused.value.code == "invoice.revenue_invalid_range"
    assert set(refused.value.fields) == {"period"}


@pytest.mark.parametrize("period", ["2026-7-01/2026-08-01", "2026-07-01/", "2026-07-01..2026-08-01", "2026-07-01/2026-08-01/2026-09-01"])
def test_a_range_not_written_as_two_days_is_invalid(period):
    with pytest.raises(ValidationError):
        run("invoice.invoice.revenue", {"period": period})


def test_the_route_answers_a_range(at, make_user):
    issued_on(at, "2025-07-01", 10000)
    at(DEC_18)
    accountant = Client()
    accountant.force_login(make_user("gema", role="hub_accountant"))

    served = accountant.get("/api/invoice/revenue", {"period": FISCAL_YEAR}, HTTP_HOST=HOST)
    reversed_range = accountant.get("/api/invoice/revenue", {"period": "2026-06-30/2026-01-01"}, HTTP_HOST=HOST)

    assert served.status_code == 200, served.content
    assert figures(served.json(), "period", "date_from", "base") == {"period": FISCAL_YEAR, "date_from": "2025-07-01", "base": 10000}
    assert (reversed_range.status_code, reversed_range.json()["error"]["code"]) == (422, "invoice.revenue_invalid_range")
