"""The expense app's tables: what keeps a supplier, an expense, its tax lines and the register counter of each year
unique, and what goes with an expense when it is deleted."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.expense.tests.conftest import HUB_DB, make_expense

pytestmark = HUB_DB


def test_two_suppliers_never_share_a_tax_id_and_any_number_may_have_none():
    from apps.expense.models import Supplier

    Supplier.objects.create(name="Bar Pepe")
    Supplier.objects.create(name="Kiosk")
    Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    with pytest.raises(IntegrityError), atomic():
        Supplier.objects.create(name="Iberdrola Clientes", tax_id="A95758389")


def test_the_same_file_is_never_two_expenses():
    make_expense(sha="a" * 64)
    with pytest.raises(IntegrityError), atomic():
        make_expense(sha="a" * 64)


def test_a_register_number_is_given_once_per_year():
    make_expense(registry_year=2026, registry_number=1, sha="1" * 64)
    make_expense(registry_year=2027, registry_number=1, sha="2" * 64)
    with pytest.raises(IntegrityError), atomic():
        make_expense(registry_year=2026, registry_number=1, sha="3" * 64)


def test_a_new_expense_is_an_invoice_being_read_and_unpaid():
    from apps.expense.models import Expense

    expense = Expense.objects.create(
        file_key="expense/a.pdf", file_name="a.pdf", file_type="application/pdf", file_size=1, file_sha256="f" * 64
    )
    assert (expense.status, expense.kind, expense.paid, expense.total, expense.reading_failure) == (
        "reading",
        "invoice",
        False,
        0,
        "",
    )


def test_deleting_an_expense_takes_its_tax_lines_and_never_its_supplier():
    from apps.expense.models import ExpenseTaxLine, Supplier

    supplier = Supplier.objects.create(name="Iberdrola", tax_id="A95758389")
    expense = make_expense(supplier=supplier, lines=[(10000, "21.00", 2100), (5000, "10.00", 500)])
    assert [line.rate for line in expense.tax_lines.all()] == [pytest.approx(21), pytest.approx(10)]
    expense.delete()
    assert not ExpenseTaxLine.objects.exists()
    assert Supplier.objects.filter(pk=supplier.pk).exists()


def test_the_counter_of_a_year_starts_at_zero():
    from apps.expense.models import RegistryCounter

    assert RegistryCounter.objects.create(year=2026).current_number == 0
    with pytest.raises(IntegrityError), atomic():
        RegistryCounter.objects.create(year=2026)


def test_an_expense_goes_with_one_bank_charge_at_most_and_a_charge_may_have_none():
    from apps.expense.tests.conftest import make_charge

    expense = make_expense(total=12100)
    make_charge(expense=expense)
    make_charge()
    make_charge()
    with pytest.raises(IntegrityError), atomic():
        make_charge(expense=expense)


def test_deleting_an_expense_releases_its_charge_and_forgets_its_rejections():
    from apps.expense.models import BankCharge, BankChargeRejection
    from apps.expense.tests.conftest import make_charge

    expense, other = make_expense(total=12100), make_expense(total=12100)
    charge = make_charge(expense=expense)
    BankChargeRejection.objects.create(charge=charge, expense=other)
    expense.delete()
    other.delete()
    charge = BankCharge.objects.get(pk=charge.pk)
    assert charge.expense_id is None
    assert not BankChargeRejection.objects.exists()


def test_deleting_a_statement_takes_its_charges_and_never_their_expenses():
    from apps.expense.models import BankCharge, Expense
    from apps.expense.tests.conftest import make_charge, make_statement

    statement = make_statement()
    make_charge(statement=statement, expense=make_expense(total=12100))
    make_charge(statement=statement)
    statement.delete()
    assert not BankCharge.objects.exists()
    assert Expense.objects.count() == 1


def test_a_charge_rejects_an_expense_once():
    from apps.expense.models import BankChargeRejection
    from apps.expense.tests.conftest import make_charge

    charge, expense = make_charge(), make_expense()
    BankChargeRejection.objects.create(charge=charge, expense=expense)
    with pytest.raises(IntegrityError), atomic():
        BankChargeRejection.objects.create(charge=charge, expense=expense)


def test_a_charge_is_a_positive_amount():
    from apps.expense.tests.conftest import make_charge

    with pytest.raises(IntegrityError), atomic():
        make_charge(amount=0)
