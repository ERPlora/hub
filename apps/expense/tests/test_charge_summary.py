"""What the Dashboard says of the bank: how many charges of some dates have no invoice and what they add up to, and how
far the charges linked with an expense of another amount are from it."""

import datetime as dt

import pytest
from live.errors import PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_charge, make_expense, make_statement, run

pytestmark = HUB_DB

OCTOBER = {"date_from": "2026-10-01", "date_to": "2026-10-31"}


def summary(dates=None, ctx=None):
    return run("expense.charge.summary", dates or {}, ctx)


def test_with_no_statement_uploaded_it_says_so_instead_of_a_zero():
    answer = summary(OCTOBER)
    assert (answer.statements, answer.missing, answer.missing_amount, answer.difference) == (0, 0, 0, 0)


def test_the_charges_without_invoice_of_the_dates_and_what_they_add_up_to():
    statement = make_statement()
    make_charge(statement=statement, date=dt.date(2026, 10, 3), amount=12100)
    make_charge(statement=statement, date=dt.date(2026, 10, 31), amount=4590, description="MAKRO")
    make_charge(statement=statement, date=dt.date(2026, 11, 1), amount=999, description="NOVIEMBRE")
    make_charge(statement=statement, date=dt.date(2026, 10, 10), amount=900, description="COMISION", no_invoice_needed=True)
    make_charge(statement=statement, date=dt.date(2026, 10, 12), amount=6050, expense=make_expense(total=6050))
    answer = summary(OCTOBER)
    assert (answer.statements, answer.missing, answer.missing_amount) == (1, 2, 16690)
    assert (summary().missing, summary().missing_amount) == (3, 17689)


def test_the_difference_of_the_charges_linked_with_an_expense_of_another_amount():
    statement = make_statement()
    make_charge(statement=statement, date=dt.date(2026, 10, 24), amount=1032, expense=make_expense(total=1085))
    make_charge(statement=statement, date=dt.date(2026, 10, 25), amount=2000, expense=make_expense(total=1950), description="B")
    make_charge(statement=statement, date=dt.date(2026, 10, 26), amount=6050, expense=make_expense(total=6050), description="C")
    make_charge(statement=statement, date=dt.date(2026, 11, 2), amount=500, expense=make_expense(total=100), description="D")
    assert summary(OCTOBER).difference == -3


def test_whoever_sees_the_bank_but_not_the_business_totals_gets_the_count_without_the_amounts():
    from live.context import OperationContext

    from apps.expense.tests.conftest import A

    make_charge(statement=make_statement(), date=dt.date(2026, 10, 3), amount=12100)
    only_bank = OperationContext(scope=A, actor="tester", permissions=frozenset({"expense.view_bank"}))
    answer = summary(OCTOBER, only_bank)
    assert (answer.missing, answer.missing_amount, answer.difference) == (1, None, None)


@pytest.mark.parametrize("role", ["hub_manager", "hub_accountant"])
def test_only_who_sees_the_bank_gets_it(role):
    with pytest.raises(PermissionDenied):
        summary(OCTOBER, ctx_for(role))
