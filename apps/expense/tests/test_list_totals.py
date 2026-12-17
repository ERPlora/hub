"""The figures over the Expenses list (EXPENSE-F10): what its confirmed expenses add up to, what is still to pay of them
and the part of it already past its due date, for the same search and filters as the list. Each figure counts the rows
the list keeps under its status, so pressing a figure shows exactly what it adds up."""

import dataclasses
import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, run
from base.tenancy.context import use_hub

pytestmark = HUB_DB

TOTALS = "expense.expense.totals"
#: Monday 14 December 2026, at noon in Madrid.
NOON = dt.datetime(2026, 12, 14, 11, 0, tzinfo=dt.UTC)
DEC_1 = dt.date(2026, 12, 1)
NOTHING = {
    "spent_amount": 0,
    "spent_count": 0,
    "unpaid_amount": 0,
    "unpaid_count": 0,
    "overdue_amount": 0,
    "overdue_count": 0,
}


@pytest.fixture(autouse=True)
def december(at):
    at(("Europe/Madrid", NOON))


def totals(ctx=None, **filters) -> dict:
    return run(TOTALS, filters, ctx).model_dump()


def listed(**filters) -> set:
    return {row.id for row in run("expense.expense.list", {"limit": 100, **filters}).rows}


def confirmed(total: int, *, paid: bool = False, due: dt.date | None = None, **values):
    return make_expense(status="confirmed", total=total, paid=paid, due_date=due, issue_date=DEC_1, **values)


def test_spent_unpaid_and_overdue_are_what_the_list_keeps_under_those_statuses():
    late = confirmed(12100, due=dt.date(2026, 12, 10))
    not_yet = confirmed(5000, due=dt.date(2026, 12, 20))
    no_due_date = confirmed(800)
    paid = confirmed(3000, paid=True, due=dt.date(2026, 12, 1))
    make_expense(status="to_review", total=999, paid=False, due_date=dt.date(2026, 12, 2), issue_date=DEC_1)
    make_expense(status="reading", total=0)
    assert totals() == {
        "spent_amount": 20900,
        "spent_count": 4,
        "unpaid_amount": 17900,
        "unpaid_count": 3,
        "overdue_amount": 12100,
        "overdue_count": 1,
    }
    assert listed(status="confirmed") == {late.id, not_yet.id, no_due_date.id, paid.id}
    assert listed(status="unpaid") == {late.id, not_yet.id, no_due_date.id}
    assert listed(status="overdue") == {late.id}


def test_what_falls_due_today_is_not_overdue_yet():
    today = confirmed(4000, due=dt.date(2026, 12, 14))
    assert (totals()["overdue_count"], totals()["unpaid_count"]) == (0, 1)
    assert listed(status="overdue") == set()
    assert listed(status="unpaid") == {today.id}


def test_the_figures_follow_the_list_search_and_filters_but_its_status():
    from apps.expense.models import Supplier

    iberdrola = Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    confirmed(12100, due=dt.date(2026, 12, 10), supplier=iberdrola, supplier_name="Iberdrola", kind="invoice")
    confirmed(800, supplier_name="Bar Pepe", kind="receipt")
    make_expense(status="confirmed", total=7000, paid=False, issue_date=dt.date(2026, 11, 30))
    december_only = {"date_from": "2026-12-01", "date_to": "2026-12-31"}
    assert totals(**december_only)["spent_amount"] == 12900
    assert totals(**december_only, search="iberdrola")["overdue_amount"] == 12100
    assert totals(**december_only, kind="receipt")["unpaid_amount"] == 800
    assert totals(supplier_id=str(iberdrola.id))["spent_count"] == 1
    assert totals(paid=True) == NOTHING


def test_whoever_cannot_see_the_business_totals_gets_the_counts_but_no_amount():
    confirmed(12100, due=dt.date(2026, 12, 10))
    sees_the_expenses_only = dataclasses.replace(ctx_for(), permissions=frozenset({"expense.view"}))
    assert totals(sees_the_expenses_only) == {
        "spent_amount": None,
        "spent_count": 1,
        "unpaid_amount": None,
        "unpaid_count": 1,
        "overdue_amount": None,
        "overdue_count": 1,
    }


def test_whoever_cannot_see_the_expenses_gets_no_figures():
    with pytest.raises(PermissionDenied):
        totals(ctx_for("hub_employee"))


def test_what_business_a_spends_business_b_never_adds_up(hub_b):
    from apps.expense.tests.conftest import B

    confirmed(12100, due=dt.date(2026, 12, 10))
    with use_hub(hub_b):
        assert totals(ctx_for(scope=B)) == NOTHING
