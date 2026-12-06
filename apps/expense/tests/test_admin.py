"""The Django admin of the expense app: support sees the suppliers, the expenses with their tax lines and the register
counters, and changes nothing (every write goes through the operations)."""

from django.contrib import admin

from apps.expense.models import Expense, RegistryCounter, Supplier


def test_every_model_is_in_the_admin_and_read_only(rf):
    request = rf.get("/admin/")
    for model in (Supplier, Expense, RegistryCounter):
        model_admin = admin.site._registry[model]
        assert not model_admin.has_add_permission(request)
        assert not model_admin.has_change_permission(request)
        assert not model_admin.has_delete_permission(request)


def test_an_expense_shows_its_tax_lines():
    [inline] = admin.site._registry[Expense].inlines
    assert inline.model.__name__ == "ExpenseTaxLine"
