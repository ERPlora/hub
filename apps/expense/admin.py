"""Django admin of the expense app, read only: support looks; every write goes through the operations, which number,
file the supplier and record their events."""

from django.contrib import admin

from apps.expense.models import Expense, ExpenseTaxLine, RegistryCounter, Supplier


class ReadOnly:
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class ExpenseTaxLineInline(ReadOnly, admin.TabularInline):
    model = ExpenseTaxLine
    extra = 0
    fields = ("position", "base", "rate", "tax")


@admin.register(Supplier)
class SupplierAdmin(ReadOnly, admin.ModelAdmin):
    list_display = ("name", "tax_id", "updated_at")
    search_fields = ("name", "tax_id")


@admin.register(Expense)
class ExpenseAdmin(ReadOnly, admin.ModelAdmin):
    list_display = ("supplier_name", "number", "issue_date", "total", "status", "registry_year", "registry_number")
    list_filter = ("status", "kind", "paid")
    search_fields = ("supplier_name", "supplier_tax_id", "number", "file_name")
    inlines = [ExpenseTaxLineInline]


@admin.register(RegistryCounter)
class RegistryCounterAdmin(ReadOnly, admin.ModelAdmin):
    list_display = ("year", "current_number")
