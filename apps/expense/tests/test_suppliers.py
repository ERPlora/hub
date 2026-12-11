"""The suppliers: their list with how many expenses each has, one of them, and changing its name or its tax ID, never to
another supplier's."""

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent

from apps.expense.tests.conftest import HUB_DB, ctx_for, make_expense, run

pytestmark = HUB_DB


def supplier(name="Iberdrola", tax_id="A95758389"):
    from apps.expense.models import Supplier

    return Supplier.objects.create(name=name, tax_id=tax_id)


def test_the_list_is_by_name_with_how_many_expenses_each_has():
    iberdrola = supplier()
    kiosk = supplier("Kiosk", "")
    make_expense(supplier=iberdrola)
    make_expense(supplier=iberdrola)
    page = run("expense.supplier.list", {})
    assert [(row.id, row.expense_count) for row in page.rows] == [(iberdrola.id, 2), (kiosk.id, 0)]
    assert [row.id for row in run("expense.supplier.list", {"search": "a9575"}).rows] == [iberdrola.id]


def test_the_list_sorts_by_name_tax_id_or_expenses_both_ways():
    iberdrola = supplier()
    kiosk = supplier("kiosk", "B1")
    bar = supplier("Bar Pepe", "C2")
    make_expense(supplier=bar)
    make_expense(supplier=bar)
    make_expense(supplier=kiosk)

    def ids(**params) -> list:
        return [row.id for row in run("expense.supplier.list", params).rows]

    assert ids(sort="name", dir="desc") == [kiosk.id, iberdrola.id, bar.id]
    assert ids(sort="tax_id", dir="asc") == [iberdrola.id, kiosk.id, bar.id]
    assert ids(sort="expense_count", dir="desc") == [bar.id, kiosk.id, iberdrola.id]


def test_one_supplier():
    iberdrola = supplier()
    got = run("expense.supplier.get", {"id": str(iberdrola.id)})
    assert (got.name, got.tax_id, got.expense_count) == ("Iberdrola", "A95758389", 0)
    with pytest.raises(NotFound):
        run("expense.supplier.get", {"id": "01938f1e-0000-7000-8000-000000000001"})


def test_changing_a_supplier_changes_only_what_is_sent():
    iberdrola = supplier()
    changed = run("expense.supplier.update", {"id": str(iberdrola.id), "name": "Iberdrola Clientes"})
    assert (changed.name, changed.tax_id) == ("Iberdrola Clientes", "A95758389")
    assert list(OutboxEvent.objects.values_list("name", "payload")) == [
        ("expense.supplier.updated", {"id": str(iberdrola.id)})
    ]


def test_a_tax_id_is_never_another_suppliers():
    supplier()
    kiosk = supplier("Kiosk", "")
    with pytest.raises(Conflict) as refused:
        run("expense.supplier.update", {"id": str(kiosk.id), "tax_id": " a95758389"})
    assert refused.value.code == "expense.supplier_exists"
    assert refused.value.fields == {"tax_id": "There is already a supplier with that tax ID."}


def test_the_accountant_sees_the_suppliers_and_changes_none():
    iberdrola = supplier()
    assert run("expense.supplier.list", {}, ctx_for("hub_accountant")).total == 1
    with pytest.raises(PermissionDenied):
        run("expense.supplier.update", {"id": str(iberdrola.id), "name": "X"}, ctx_for("hub_accountant"))
