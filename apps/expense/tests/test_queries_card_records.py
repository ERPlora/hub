"""What the assistant's cards of the bank and of a reading read: the record in words, and the write's own refusals."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_charge, make_expense, make_statement, ready_to_confirm, run

pytestmark = HUB_DB

GONE = "0190d1a3-0000-7000-8000-000000000000"


def test_a_charge_is_named_by_its_words_its_day_and_its_amount():
    charge = make_charge()
    named = run("expense.charge.get", {"id": str(charge.pk)}, ctx_for(language="es"))
    assert (named.id, named.name) == (charge.pk, "RECIBO IBERDROLA CLIENTES · 15 oct 2026 · 121,00\xa0€")


def test_a_charge_with_no_words_at_all_is_named_by_its_day_and_its_amount():
    charge = make_charge(description="", details="")
    assert run("expense.charge.get", {"id": str(charge.pk)}).name == "Oct 15, 2026 · €121.00"


def test_a_statement_says_how_many_charges_are_its_own_now():
    statement = make_statement(charges_read=7)
    make_charge(statement=statement)
    make_charge()
    named = run("expense.statement.get", {"id": str(statement.pk)})
    assert (named.name, named.charges) == ("october.csv", 1)


def test_a_charge_may_be_linked_again_with_its_own_expense_and_not_with_anothers():
    expense = ready_to_confirm()
    own, other = make_charge(expense=expense), make_charge(description="OTRO")
    assert run("expense.charge.link_check", {"id": str(own.pk), "expense_id": str(expense.pk)}).id == own.pk
    with pytest.raises(Conflict) as refused:
        run("expense.charge.link_check", {"id": str(other.pk), "expense_id": str(expense.pk)}, ctx_for(language="es"))
    assert refused.value.code == "expense.invoice_taken"
    assert str(refused.value.message) == "Esa factura ya va con otro cargo."


@pytest.mark.parametrize(("failure", "again"), [("quota", True), ("unavailable", True), ("unreadable", False), ("", False)])
def test_only_what_waiting_may_mend_is_read_again(failure, again):
    data = {"id": str(make_expense(reading_failure=failure).pk)}
    if again:
        assert str(run("expense.reading.retry_check", data).id) == data["id"]
        return
    with pytest.raises(Conflict):
        run("expense.reading.retry_check", data)


@pytest.mark.parametrize("name", ["expense.charge.get", "expense.statement.get", "expense.reading.retry_check"])
def test_a_record_that_is_gone_is_not_found(name):
    with pytest.raises(NotFound):
        run(name, {"id": GONE})


def test_a_manager_reads_nothing_of_the_bank():
    with pytest.raises(PermissionDenied):
        run("expense.charge.get", {"id": str(make_charge().pk)}, ctx_for("hub_manager"))
