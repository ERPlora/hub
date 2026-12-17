"""The balance (EXPENSE-F12): Invoicing's income and output VAT for the period, the confirmed expenses by their date (an
invoice's bases, a receipt's total), the VAT to pay or to offset and what is owed to suppliers; and the expenses by
category, by month and by supplier, with the next due dates."""

import dataclasses
import datetime as dt

import pytest
from live.errors import InvalidPayload, PermissionDenied
from live.sensitive import hidden
from pydantic import ValidationError

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, ready_to_confirm, run
from apps.invoice.tests.manual import line, manual

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]

#: Noon of 18 December 2026 in Madrid.
DEC_18 = ("Europe/Madrid", dt.datetime(2026, 12, 18, 11, 0, tzinfo=dt.UTC))


def summary(period="this_month", ctx=None):
    return run("expense.balance.summary", {"period": period}, ctx)


def confirmed(**fields):
    return ready_to_confirm(status="confirmed", **fields)


def test_the_balance_of_the_month(at):
    at(DEC_18)
    manual(issue_date="2026-12-03", lines=[line(100000, "21")])
    confirmed(number="F-1", issue_date=dt.date(2026, 12, 5))
    make_expense(status="confirmed", kind="receipt", supplier_name="Kiosk", issue_date=dt.date(2026, 12, 6), total=350)
    ready_to_confirm(number="F-2", issue_date=dt.date(2026, 12, 7))
    confirmed(number="F-3", issue_date=dt.date(2026, 11, 30))
    confirmed(number="F-4", issue_date=dt.date(2026, 12, 8), paid=True)
    answer = summary()
    assert (answer.date_from, answer.date_to) == (dt.date(2026, 12, 1), dt.date(2026, 12, 31))
    assert (answer.income, answer.expenses, answer.result) == (100000, 20350, 79650)
    assert (answer.vat_output, answer.vat_input, answer.vat_due, answer.vat_to_offset) == (21000, 4200, 16800, 0)
    assert (answer.payable, answer.payable_count, answer.expense_count) == (12100 + 350 + 12100, 3, 3)


def test_more_input_vat_than_output_is_vat_to_offset(at):
    at(DEC_18)
    confirmed(issue_date=dt.date(2026, 12, 5))
    answer = summary()
    assert (answer.vat_due, answer.vat_to_offset, answer.result) == (0, 2100, -10000)


def test_a_receipts_vat_is_never_input_vat(at):
    at(DEC_18)
    make_expense(status="confirmed", kind="receipt", supplier_name="Kiosk", issue_date=dt.date(2026, 12, 6),
                 lines=[(1000, "21.00", 210)], total=1210)  # fmt: skip
    answer = summary()
    assert (answer.expenses, answer.vat_input) == (1210, 0)


def test_the_expenses_by_category_and_the_next_due_dates(at):
    at(DEC_18)
    rent = confirmed(number="F-1", category="rent", issue_date=dt.date(2026, 12, 1), due_date=dt.date(2026, 12, 10))
    power = confirmed(number="F-2", issue_date=dt.date(2026, 12, 2), due_date=dt.date(2027, 1, 5))
    confirmed(number="F-3", issue_date=dt.date(2026, 12, 3), due_date=dt.date(2026, 12, 20), paid=True)
    make_expense(status="confirmed", kind="receipt", category="", supplier_name="Kiosk",
                 issue_date=dt.date(2026, 12, 6), total=350)  # fmt: skip
    answer = run("expense.balance.breakdown", {"period": "this_month"})
    assert [(row.category, row.amount, row.count) for row in answer.categories] == [
        ("supplies", 20000, 2),
        ("rent", 10000, 1),
        ("", 350, 1),
    ]
    assert [(row.id, row.due_date, row.overdue) for row in answer.upcoming] == [
        (rent.id, dt.date(2026, 12, 10), True),
        (power.id, dt.date(2027, 1, 5), False),
    ]


def breakdown(period):
    return run("expense.balance.breakdown", {"period": period})


def test_an_expense_counts_by_its_issue_date_never_by_when_it_was_confirmed(at):
    at(DEC_18)
    march = ready_to_confirm(number="F-1", issue_date=dt.date(2026, 3, 10))
    run("expense.expense.confirm", {"id": str(march.id)})
    periods = ("2026-03", "2026-Q1", "2026-H1", "2026", "2026-12", "2026-Q4", "2026-H2", "this_month")
    assert {period: summary(period).expenses for period in periods} == {
        "2026-03": 10000,
        "2026-Q1": 10000,
        "2026-H1": 10000,
        "2026": 10000,
        "2026-12": 0,
        "2026-Q4": 0,
        "2026-H2": 0,
        "this_month": 0,
    }
    assert [(row.category, row.amount) for row in breakdown("2026-Q1").categories] == [("supplies", 10000)]
    assert breakdown("2026-12").categories == []


def test_the_second_half_and_its_income_span_july_to_december(at):
    at(("Europe/Madrid", dt.datetime(2026, 7, 2, 11, 0, tzinfo=dt.UTC)))
    manual(issue_date="2026-07-02", lines=[line(50000, "21")])
    at(DEC_18)
    confirmed(number="F-1", issue_date=dt.date(2026, 6, 30))
    confirmed(number="F-2", issue_date=dt.date(2026, 7, 1))
    answer = summary("2026-H2")
    assert (answer.period, answer.date_from, answer.date_to) == ("2026-H2", dt.date(2026, 7, 1), dt.date(2026, 12, 31))
    assert (answer.income, answer.expenses, answer.expense_count, answer.vat_due) == (50000, 10000, 1, 10500 - 2100)
    assert (summary("2026-H1").income, summary("2026-H1").expenses) == (0, 10000)


def test_last_year_is_its_own_income_and_expenses(at):
    at(("Europe/Madrid", dt.datetime(2025, 11, 3, 11, 0, tzinfo=dt.UTC)))
    manual(issue_date="2025-11-03", lines=[line(40000, "21")])
    at(DEC_18)
    confirmed(number="F-1", issue_date=dt.date(2025, 11, 4))
    confirmed(number="F-2", issue_date=dt.date(2026, 1, 2))
    last_year = summary("2025")
    assert (last_year.date_from, last_year.date_to) == (dt.date(2025, 1, 1), dt.date(2025, 12, 31))
    assert (last_year.income, last_year.expenses, last_year.result) == (40000, 10000, 30000)
    assert [(row.category, row.amount) for row in breakdown("2025-Q4").categories] == [("supplies", 10000)]
    assert (summary("2026").income, summary("2026").expenses) == (0, 10000)


def test_a_range_of_dates_is_its_own_income_and_expenses(at):
    at(("Europe/Madrid", dt.datetime(2025, 7, 1, 11, 0, tzinfo=dt.UTC)))
    manual(issue_date="2025-07-01", lines=[line(40000, "21")])
    at(DEC_18)
    confirmed(number="F-1", issue_date=dt.date(2025, 6, 30))
    confirmed(number="F-2", issue_date=dt.date(2026, 6, 30), category="rent")
    confirmed(number="F-3", issue_date=dt.date(2026, 7, 1))
    fiscal_year = summary("2025-07-01/2026-06-30")
    assert (fiscal_year.period, fiscal_year.date_from, fiscal_year.date_to) == ("2025-07-01/2026-06-30", dt.date(2025, 7, 1), dt.date(2026, 6, 30))
    assert (fiscal_year.income, fiscal_year.expenses, fiscal_year.expense_count, fiscal_year.vat_due) == (40000, 10000, 1, 8400 - 2100)
    split = breakdown("2025-07-01/2026-06-30")
    assert [(row.category, row.amount) for row in split.categories] == [("rent", 10000)]
    assert (split.months[0].month, split.months[-1].month) == (dt.date(2025, 7, 1), dt.date(2026, 6, 1))


@pytest.mark.parametrize("period", ["2026-Q5", "2026-H3", "2026-S1", "next_week", "2026-07-01..2026-08-01"])
def test_a_period_that_is_not_one_is_refused(period):
    with pytest.raises(ValidationError):
        summary(period)
    with pytest.raises(ValidationError):
        breakdown(period)


def test_the_accountant_sees_the_balance_and_the_employee_does_not(at):
    at(DEC_18)
    assert summary(ctx=ctx_for("hub_accountant")).income == 0
    with pytest.raises(PermissionDenied):
        summary(ctx=ctx_for("hub_employee"))


def test_the_expenses_of_the_twelve_months_up_to_the_period(at):
    at(DEC_18)
    confirmed(number="F-1", issue_date=dt.date(2026, 1, 5))
    confirmed(number="F-2", issue_date=dt.date(2026, 12, 2))
    make_expense(status="confirmed", kind="receipt", supplier_name="Kiosk", issue_date=dt.date(2026, 12, 6), total=350)
    confirmed(number="F-3", issue_date=dt.date(2025, 12, 31))
    ready_to_confirm(number="F-4", issue_date=dt.date(2026, 12, 7))
    months = breakdown("this_month").months
    assert [row.month for row in months] == [dt.date(2026, month, 1) for month in range(1, 13)]
    assert [row.amount for row in months] == [10000, *[0] * 10, 10350]
    first_quarter = breakdown("2026-Q1").months
    assert (first_quarter[0].month, first_quarter[-1].month) == (dt.date(2025, 4, 1), dt.date(2026, 3, 1))
    assert [row.amount for row in first_quarter[-4:]] == [10000, 10000, 0, 0]


def test_the_suppliers_the_period_spent_most_on(at):
    from apps.expense.models import Supplier

    at(DEC_18)
    power = Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    market = Supplier.objects.create(name="Makro", tax_id="A28647451")
    kiosk = Supplier.objects.create(name="Kiosk")
    confirmed(supplier=power, number="F-1", issue_date=dt.date(2026, 12, 2))
    confirmed(supplier=power, number="F-2", issue_date=dt.date(2026, 12, 3))
    confirmed(supplier=market, number="M-1", issue_date=dt.date(2026, 12, 4), lines=[(30000, "10.00", 3000)], total=33000)
    confirmed(supplier=market, number="M-0", issue_date=dt.date(2026, 11, 30))
    make_expense(status="confirmed", kind="receipt", supplier=kiosk, supplier_name="Kiosk",
                 issue_date=dt.date(2026, 12, 6), total=350)  # fmt: skip
    ready_to_confirm(supplier=kiosk, number="K-2", issue_date=dt.date(2026, 12, 7))
    assert [(row.id, row.name, row.amount, row.count) for row in breakdown("this_month").suppliers] == [
        (market.id, "Makro", 30000, 1),
        (power.id, "Iberdrola", 20000, 2),
        (kiosk.id, "Kiosk", 350, 1),
    ]


def test_only_the_five_suppliers_with_the_most(at):
    from apps.expense.models import Supplier

    at(DEC_18)
    for cents in (100, 600, 300, 500, 200, 400):
        supplier = Supplier.objects.create(name=f"S{cents}")
        make_expense(status="confirmed", kind="receipt", supplier=supplier, supplier_name=supplier.name,
                     issue_date=dt.date(2026, 12, 6), total=cents)  # fmt: skip
    assert [row.name for row in breakdown("this_month").suppliers] == ["S600", "S500", "S400", "S300", "S200"]


def test_whoever_cannot_see_the_business_totals_gets_no_amount_by_month_or_supplier(at):
    from apps.expense.models import Supplier

    at(DEC_18)
    confirmed(supplier=Supplier.objects.create(name="Iberdrola"), number="F-1", issue_date=dt.date(2026, 12, 2))
    answer = breakdown("this_month")
    viewer = dataclasses.replace(ctx_for(), permissions=frozenset({"expense.view", "expense.view_balance"}))
    shown = hidden(viewer, answer)
    assert {row.amount for row in shown.months} == {None}
    assert [(row.name, row.amount, row.count) for row in shown.suppliers] == [("Iberdrola", None, 1)]


def test_what_is_owed_today_answers_whatever_period_the_balance_refuses(at):
    at(DEC_18)
    rent = confirmed(number="F-1", issue_date=dt.date(2026, 11, 1), due_date=dt.date(2026, 12, 10))
    power = confirmed(number="F-2", issue_date=dt.date(2026, 12, 2), due_date=dt.date(2027, 1, 5))
    confirmed(number="F-3", issue_date=dt.date(2026, 12, 3), due_date=dt.date(2026, 12, 20), paid=True)
    make_expense(status="confirmed", kind="receipt", supplier_name="Kiosk", issue_date=dt.date(2025, 6, 6), total=350)
    ready_to_confirm(number="F-4", issue_date=dt.date(2026, 12, 7), due_date=dt.date(2026, 12, 30))
    with pytest.raises(InvalidPayload) as refused:
        summary("2027-01")
    assert refused.value.code == "invoice.revenue_not_started"
    answer = run("expense.balance.payable", {})
    assert (answer.payable, answer.payable_count) == (12100 + 12100 + 350, 3)
    assert [(row.id, row.due_date, row.total, row.overdue) for row in answer.upcoming] == [
        (rent.id, dt.date(2026, 12, 10), 12100, True),
        (power.id, dt.date(2027, 1, 5), 12100, False),
    ]


def test_what_is_owed_is_seen_with_the_balance_and_its_amounts_with_the_business_totals(at):
    at(DEC_18)
    confirmed(number="F-1", issue_date=dt.date(2026, 12, 2), due_date=dt.date(2026, 12, 20))
    assert run("expense.balance.payable", {}, ctx_for("hub_accountant")).payable == 12100
    sees_the_expenses_only = dataclasses.replace(ctx_for(), permissions=frozenset({"expense.view"}))
    with pytest.raises(PermissionDenied):
        run("expense.balance.payable", {}, sees_the_expenses_only)
    viewer = dataclasses.replace(ctx_for(), permissions=frozenset({"expense.view", "expense.view_balance"}))
    shown = hidden(viewer, run("expense.balance.payable", {}))
    assert (shown.payable, shown.payable_count, [row.total for row in shown.upcoming]) == (None, 1, [None])
