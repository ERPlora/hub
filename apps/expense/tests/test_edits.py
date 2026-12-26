"""Changing an expense by hand: only what is sent changes, the total comes from its tax lines, a confirmed one keeps its
register number and every datum confirming asks for; and marking one as paid."""

import datetime as dt

import pytest
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, ready_to_confirm, run

pytestmark = HUB_DB


def update(expense, **fields):
    return run("expense.expense.update", {"id": str(expense.id), **fields})


def outbox():
    return list(OutboxEvent.objects.values_list("name", "payload"))


def test_only_what_is_sent_changes():
    expense = make_expense(supplier_name="Iberdrola", number="F-1", due_date=dt.date(2026, 4, 1))
    changed = update(expense, number="F-2", due_date=None)
    assert (changed.supplier_name, changed.number, changed.due_date) == ("Iberdrola", "F-2", None)
    assert outbox() == [("expense.expense.updated", {"id": str(expense.id)})]


def test_with_a_vat_breakdown_the_total_is_their_bases_and_taxes_less_the_withholding():
    expense = make_expense()
    changed = update(
        expense,
        vat_breakdown=[{"base": 10000, "rate": "21", "tax": 2100}, {"base": 2000, "rate": "10", "tax": 200}],
        withholding_rate="15",
        withholding_amount=1500,
        total=1,
    )
    assert [(line.base, line.tax) for line in changed.vat_breakdown] == [(10000, 2100), (2000, 200)]
    assert changed.total == 12800


def test_without_a_vat_breakdown_the_total_is_the_one_given():
    assert update(make_expense(kind="receipt"), total=350, vat_breakdown=[]).total == 350


def test_sending_nothing_new_changes_nothing_and_tells_nobody():
    expense = ready_to_confirm()
    update(expense, number="F-2026-12", vat_breakdown=[{"base": 10000, "rate": "21.00", "tax": 2100}])
    assert outbox() == []


def test_a_confirmed_expense_keeps_its_number_and_files_a_new_supplier_when_its_tax_id_changes():
    from apps.expense.models import Supplier

    confirmed = run("expense.expense.confirm", {"id": str(ready_to_confirm().id)})
    OutboxEvent.objects.all().delete()
    changed = update(confirmed, supplier_tax_id="B12345678", supplier_name="Endesa")
    assert (changed.registry_number, changed.supplier.tax_id) == (1, "B12345678")
    assert Supplier.objects.count() == 2
    assert [name for name, _payload in outbox()] == ["expense.supplier.created", "expense.expense.updated"]


def test_a_confirmed_invoice_whose_tax_id_is_cleared_stays_confirmed_and_files_its_supplier_by_name():
    confirmed = run("expense.expense.confirm", {"id": str(ready_to_confirm().id)})
    changed = update(confirmed, supplier_tax_id="", supplier_name="Acme Inc.")
    assert (changed.status, changed.registry_number) == ("confirmed", 1)
    assert (changed.supplier.name, changed.supplier.tax_id) == ("Acme Inc.", "")


def test_a_confirmed_expense_never_loses_a_datum_confirming_asks_for():
    confirmed = run("expense.expense.confirm", {"id": str(ready_to_confirm().id)})
    with pytest.raises(InvalidPayload) as refused:
        update(confirmed, number="", vat_breakdown=[])
    assert set(refused.value.fields) == {"number", "vat_breakdown"}


def test_an_expense_being_read_is_not_changed():
    with pytest.raises(Conflict) as refused:
        update(make_expense(status="reading"), number="F-1")
    assert refused.value.code == "expense.still_reading"


def test_marking_as_paid_once():
    expense = make_expense(status="confirmed")
    assert run("expense.expense.mark_paid", {"id": str(expense.id)}).paid is True
    run("expense.expense.mark_paid", {"id": str(expense.id)})
    assert outbox() == [("expense.expense.paid", {"id": str(expense.id)})]


def test_a_paid_expense_keeps_its_due_date_when_corrected_and_when_it_is_owed_again():
    expense = ready_to_confirm()
    update(expense, due_date=dt.date(2026, 4, 1))
    run("expense.expense.confirm", {"id": str(expense.id)})
    assert run("expense.expense.mark_paid", {"id": str(expense.id)}).due_date == dt.date(2026, 4, 1)
    assert update(expense, category="rent").due_date == dt.date(2026, 4, 1)
    owed = update(expense, paid=False)
    assert (owed.paid, owed.due_date) == (False, dt.date(2026, 4, 1))


def test_the_accountant_changes_nothing():
    expense = make_expense()
    for name in ("expense.expense.update", "expense.expense.mark_paid"):
        with pytest.raises(PermissionDenied):
            run(name, {"id": str(expense.id)}, ctx_for("hub_accountant"))
