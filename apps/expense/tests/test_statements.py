"""Importing a bank statement keeps only its charges, never one already there, and matches them with the expenses;
deleting a statement takes its charges and leaves the expenses."""

import datetime as dt

import pytest
from pydantic import ValidationError
from live.errors import NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_charge, make_expense, make_statement, run

pytestmark = HUB_DB


def row(day: int, description: str, amount: int, month: int = 10) -> dict:
    return {"date": dt.date(2026, month, day).isoformat(), "description": description, "amount": amount}


def imported(rows: list[dict], name: str = "october.xlsx", ctx=None):
    return run("expense.statement.import", {"name": name, "rows": rows}, ctx)


def names() -> list[str]:
    return list(OutboxEvent.objects.order_by("id").values_list("name", flat=True))


def test_importing_keeps_the_statement_and_its_charges():
    from apps.expense.models import BankCharge, BankStatement

    answer = imported([row(3, "RECIBO IBERDROLA", 12100), row(20, "COMISION MANTENIMIENTO", 900)])
    statement = BankStatement.objects.get()
    assert (statement.file_name, statement.charges_read) == ("october.xlsx", 2)
    assert (statement.period_from, statement.period_to) == (dt.date(2026, 10, 3), dt.date(2026, 10, 20))
    assert sorted(BankCharge.objects.values_list("description", "amount", "statement")) == [
        ("COMISION MANTENIMIENTO", 900, statement.pk),
        ("RECIBO IBERDROLA", 12100, statement.pk),
    ]
    assert (answer.statement.id, answer.added, answer.already) == (statement.pk, 2, 0)
    assert names() == ["expense.statement.imported"]


def test_a_charge_already_there_is_not_repeated_counted_by_times():
    from apps.expense.models import BankCharge

    make_charge(date=dt.date(2026, 10, 3), description="CAFE", amount=150)
    answer = imported([row(3, "CAFE", 150), row(3, "CAFE", 150), row(4, "CAFE", 150)])
    assert (answer.added, answer.already) == (2, 1)
    assert BankCharge.objects.filter(description="CAFE").count() == 3


def test_a_statement_whose_charges_were_all_there_is_not_kept():
    from apps.expense.models import BankStatement

    make_charge(date=dt.date(2026, 10, 3), description="CAFE", amount=150)
    answer = imported([row(3, "CAFE", 150)])
    assert (answer.statement, answer.added, answer.already) == (None, 0, 1)
    assert BankStatement.objects.count() == 1
    assert names() == []


def test_the_charges_imported_are_matched_with_the_expenses():
    expense = make_expense(total=12100, issue_date=dt.date(2026, 9, 30), supplier_name="Iberdrola")
    imported([row(3, "RECIBO IBERDROLA", 12100), row(20, "COMISION", 900)])
    from apps.expense.models import BankCharge

    assert dict(BankCharge.objects.values_list("description", "expense")) == {"RECIBO IBERDROLA": expense.pk, "COMISION": None}
    assert names().count("expense.charge.updated") == 1


@pytest.mark.parametrize(
    "rows",
    [
        [],
        [{"date": "2026-10-03", "description": "CAFE", "amount": 0}],
        [{"date": "2026-10-03", "description": "CAFE", "amount": -150}],
        [{"date": "2026-13-03", "description": "CAFE", "amount": 150}],
    ],
)
def test_a_statement_without_charges_or_with_a_wrong_one_is_refused(rows):
    with pytest.raises(ValidationError):
        imported(rows)


def test_a_long_description_is_cut_to_what_is_kept():
    from apps.expense.models import BankCharge

    imported([row(3, "  " + "X" * 400 + "  ", 150)])
    assert BankCharge.objects.get().description == "X" * 300


@pytest.mark.parametrize("role", ["hub_manager", "hub_accountant", "hub_employee"])
def test_only_who_manages_the_bank_imports(role):
    with pytest.raises(PermissionDenied):
        imported([row(3, "CAFE", 150)], ctx=ctx_for(role))


def test_deleting_a_statement_takes_its_charges_and_keeps_the_expenses():
    from apps.expense.models import BankCharge, BankStatement, Expense

    statement, other = make_statement(), make_statement(file_name="september.csv")
    make_charge(statement=statement, expense=make_expense(total=12100))
    make_charge(statement=other)
    answer = run("expense.statement.delete", {"id": str(statement.pk)})
    assert answer.id == statement.pk
    assert list(BankStatement.objects.values_list("file_name", flat=True)) == ["september.csv"]
    assert BankCharge.objects.count() == 1
    assert Expense.objects.count() == 1
    assert names() == ["expense.statement.deleted"]


def test_a_released_expense_is_matched_again_after_a_statement_goes():
    from apps.expense.models import BankCharge

    expense = make_expense(total=12100, issue_date=dt.date(2026, 10, 1))
    first, second = make_statement(), make_statement(file_name="again.csv")
    make_charge(statement=first, expense=expense)
    waiting = make_charge(statement=second)
    run("expense.statement.delete", {"id": str(first.pk)})
    assert BankCharge.objects.get(pk=waiting.pk).expense_id == expense.pk


def test_a_statement_that_no_longer_exists_is_said_so():
    with pytest.raises(NotFound):
        run("expense.statement.delete", {"id": "0190d1a3-0000-7000-8000-000000000000"})


def test_only_who_manages_the_bank_deletes_a_statement():
    statement = make_statement()
    with pytest.raises(PermissionDenied):
        run("expense.statement.delete", {"id": str(statement.pk)}, ctx_for("hub_manager"))


def test_deleting_a_statement_takes_back_the_payments_its_charges_made():
    from apps.expense.models import Expense

    statement = make_statement()
    by_the_bank = make_expense(total=12100, paid=True)
    by_hand = make_expense(total=900, paid=True)
    make_charge(statement=statement, expense=by_the_bank, marked_paid=True)
    make_charge(statement=statement, amount=900, expense=by_hand, marked_paid=False)
    run("expense.statement.delete", {"id": str(statement.pk)})
    assert (Expense.objects.get(pk=by_the_bank.pk).paid, Expense.objects.get(pk=by_hand.pk).paid) == (False, True)


def test_each_charge_keeps_who_was_paid_and_the_bank_s_remarks():
    from apps.expense.models import BankCharge

    imported([{**row(3, "ADEUDO A SU CARGO", 12100), "details": "  IBERDROLA CLIENTES SAU ·  RECIBO 0042 "}])
    assert BankCharge.objects.get().details == "IBERDROLA CLIENTES SAU · RECIBO 0042"


def test_the_same_statement_again_never_repeats_its_charges_and_completes_their_details():
    from apps.expense.models import BankCharge

    imported([row(3, "ADEUDO A SU CARGO", 12100), row(4, "ADEUDO A SU CARGO", 900)])
    answer = imported([
        {**row(3, "ADEUDO A SU CARGO", 12100), "details": "IBERDROLA CLIENTES SAU"},
        {**row(4, "ADEUDO A SU CARGO", 900), "details": "BANCO COMISION"},
    ])
    assert (answer.added, answer.already) == (0, 2)
    assert sorted(BankCharge.objects.values_list("amount", "details")) == [(900, "BANCO COMISION"), (12100, "IBERDROLA CLIENTES SAU")]
