"""Confirming an expense: it needs the data of the register of received invoices, warns of a possible duplicate with a
way out, gives the next register number of the year once and files the supplier, born on its first expense."""

import datetime as dt
from zoneinfo import ZoneInfo

import pytest
from live.errors import Conflict, InvalidPayload, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, ready_to_confirm, run

pytestmark = HUB_DB

#: Ten past midnight of 1 January 2027 in Madrid: still 2026 in UTC.
NEW_YEAR = dt.datetime(2027, 1, 1, 0, 10, tzinfo=ZoneInfo("Europe/Madrid"))


def confirm(expense, **more):
    return run("expense.expense.confirm", {"id": str(expense.id), **more})


def outbox():
    return list(OutboxEvent.objects.values_list("name", flat=True))


def test_confirming_gives_the_next_register_number_of_the_businesss_year(clock, hub_a):
    hub_a.timezone = "Europe/Madrid"
    hub_a.save(update_fields=["timezone"])
    clock(NEW_YEAR)
    first = confirm(ready_to_confirm(number="F-1"))
    second = confirm(ready_to_confirm(number="F-2"))
    assert (first.status, first.registry_year, first.registry_number) == ("confirmed", 2027, 1)
    assert (second.registry_year, second.registry_number) == (2027, 2)
    assert first.confirmed_at == NEW_YEAR


def test_its_register_entry_reads_as_year_and_number_in_the_list_and_in_its_detail(clock):
    clock(NEW_YEAR)
    waiting = ready_to_confirm(number="F-0")
    confirmed = confirm(ready_to_confirm(number="F-1"))
    assert confirmed.registry == "2027-1"
    listed = {row.number: row.registry for row in run("expense.expense.list", {}).rows}
    assert listed == {"F-0": "", "F-1": "2027-1"}
    assert run("expense.expense.get", {"id": str(waiting.id)}).registry == ""


def test_confirming_files_the_supplier_on_its_first_expense_and_reuses_it_after():
    from apps.expense.models import Supplier

    first = confirm(ready_to_confirm(number="F-1", supplier_tax_id=" a95758389 "))
    second = confirm(ready_to_confirm(number="F-2", supplier_tax_id="A95758389", supplier_name="Iberdrola Clientes"))
    supplier = Supplier.objects.get()
    assert (supplier.name, supplier.tax_id) == ("Iberdrola", "A95758389")
    assert first.supplier.id == second.supplier.id == supplier.id
    assert outbox().count("expense.supplier.created") == 1
    assert outbox().count("expense.expense.confirmed") == 2


def test_a_receipt_without_tax_id_files_its_supplier_by_name():
    from apps.expense.models import Supplier

    kiosk = {"kind": "receipt", "supplier_tax_id": "", "number": "", "lines": [], "total": 350}
    confirm(ready_to_confirm(**kiosk, supplier_name="Kiosk Ana"))
    confirm(ready_to_confirm(**kiosk, supplier_name="kiosk ana", issue_date=dt.date(2026, 3, 15)))
    assert list(Supplier.objects.values_list("name", "tax_id")) == [("Kiosk Ana", "")]


def test_an_invoice_needs_the_data_of_the_register():
    expense = make_expense(kind="invoice")
    with pytest.raises(InvalidPayload) as refused:
        confirm(expense)
    assert set(refused.value.fields) == {"supplier_name", "number", "issue_date", "vat_breakdown"}


def test_an_invoice_whose_supplier_prints_no_tax_id_is_confirmed_and_files_its_supplier_by_name():
    from apps.expense.models import Supplier

    abroad = {"supplier_tax_id": "", "lines": [(1085, "0", 0)], "total": 1085}
    first = confirm(ready_to_confirm(**abroad, supplier_name="Acme Inc.", number="INV-1"))
    second = confirm(ready_to_confirm(**abroad, supplier_name="ACME INC.", number="INV-2"))
    assert (first.status, first.registry_number, second.registry_number) == ("confirmed", 1, 2)
    assert list(Supplier.objects.values_list("name", "tax_id")) == [("Acme Inc.", "")]
    assert first.supplier.id == second.supplier.id


def test_an_invoice_without_tax_id_is_a_possible_duplicate_of_another_of_its_supplier_with_its_number():
    abroad = {"supplier_tax_id": "", "supplier_name": "Acme Inc.", "number": "INV-1"}
    confirm(ready_to_confirm(**abroad))
    with pytest.raises(Conflict) as warned:
        confirm(ready_to_confirm(**abroad))
    assert warned.value.code == "expense.possible_duplicate"


@pytest.mark.parametrize(
    ("language", "said"),
    [
        ("en", "Add at least one VAT line. If the invoice has no VAT, use 0%."),
        ("es", "Añade al menos una línea de IVA. Si la factura no lleva IVA, pon 0 %."),
    ],
)
def test_an_invoice_without_vat_lines_is_told_to_add_one_even_at_0_percent(language, said):
    expense = ready_to_confirm(lines=[])
    with pytest.raises(InvalidPayload) as refused:
        run("expense.expense.confirm", {"id": str(expense.id)}, ctx_for(language=language))
    assert refused.value.fields == {"vat_breakdown": said}


def test_an_invoice_with_a_line_at_0_percent_is_confirmed():
    confirmed = confirm(ready_to_confirm(lines=[(967, "0", 0)], total=967))
    assert (confirmed.status, confirmed.total) == ("confirmed", 967)


def test_a_receipt_needs_its_supplier_its_date_and_its_total():
    expense = make_expense(kind="receipt")
    with pytest.raises(InvalidPayload) as refused:
        confirm(expense)
    assert set(refused.value.fields) == {"supplier_name", "issue_date", "total"}


def test_a_possible_duplicate_stops_the_confirmation_until_the_person_says_it_is_another_invoice():
    confirm(ready_to_confirm())
    again = ready_to_confirm(number="f-2026-12")
    with pytest.raises(Conflict) as warned:
        confirm(again)
    assert warned.value.code == "expense.possible_duplicate"
    assert confirm(again, other_invoice=True).registry_number == 2


def test_once_confirmed_as_another_invoice_neither_expense_is_a_possible_duplicate_any_more():
    earlier = ready_to_confirm()
    confirm(earlier)
    again = ready_to_confirm()
    confirmed = confirm(again, other_invoice=True)
    flags = {row.id: row.possible_duplicate for row in run("expense.expense.list", {}).rows}
    assert flags == {earlier.id: False, again.id: False}
    assert (confirmed.possible_duplicate, confirmed.duplicates) == (False, [])
    shown = run("expense.expense.get", {"id": str(earlier.id)})
    assert (shown.possible_duplicate, shown.duplicates) == (False, [])


def test_an_expense_being_read_is_not_confirmed():
    with pytest.raises(Conflict) as refused:
        confirm(make_expense(status="reading"))
    assert refused.value.code == "expense.still_reading"


def test_confirming_again_changes_nothing():
    expense = ready_to_confirm()
    confirm(expense)
    OutboxEvent.objects.all().delete()
    assert confirm(expense).registry_number == 1
    assert outbox() == []


def test_the_accountant_does_not_confirm():
    with pytest.raises(PermissionDenied):
        run("expense.expense.confirm", {"id": str(ready_to_confirm().id)}, ctx_for("hub_accountant"))
