"""The balance (EXPENSE-F12): Invoicing's income and output VAT for the period, the confirmed expenses by their date (an
invoice's bases, a receipt's total), the VAT to pay or to offset and what is owed to suppliers; and the expenses by
category with the next due dates."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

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


def test_the_accountant_sees_the_balance_and_the_employee_does_not(at):
    at(DEC_18)
    assert summary(ctx=ctx_for("hub_accountant")).income == 0
    with pytest.raises(PermissionDenied):
        summary(ctx=ctx_for("hub_employee"))
