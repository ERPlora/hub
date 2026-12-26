"""Django admin of Sales orders: the orders with their lines, for the platform's staff to look at. An order changes only
through its operations (with their events and Invoicing's invoice), never here."""

from django.contrib import admin

from apps.sales_order.models import SalesOrder, SalesOrderLine


class ReadOnly:
    def has_add_permission(self, request, obj=None) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False


class SalesOrderLineInline(ReadOnly, admin.TabularInline):
    model = SalesOrderLine
    fields = ("position", "name", "sku", "boxes", "kilos", "unit_price", "discount", "rule", "tax_rate", "surcharge_rate", "amount")
    readonly_fields = fields
    extra = 0


@admin.register(SalesOrder)
class SalesOrderAdmin(ReadOnly, admin.ModelAdmin):
    list_display = ("number", "customer_name", "status", "delivery_date", "total_amount", "created_at")
    list_filter = ("status",)
    search_fields = ("number", "customer_name")
    inlines = [SalesOrderLineInline]
