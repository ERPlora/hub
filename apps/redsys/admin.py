"""Django admin of Redsys, for the platform's staff to look at: what a payment says comes from Redsys and the settings
change by their operations. The sealed key is never shown."""

from django.contrib import admin

from apps.redsys.models import Payment, Refund, Settings
from base.admin import ReadOnlyAdmin


@admin.register(Settings)
class SettingsAdmin(ReadOnlyAdmin):
    list_display = ("merchant_code", "terminal", "environment", "table_payments", "updated_at")
    exclude = ("key_token",)


@admin.register(Payment)
class PaymentAdmin(ReadOnlyAdmin):
    list_display = ("created_at", "title", "amount", "order_number", "environment", "status")
    list_filter = ("status", "environment")
    search_fields = ("title", "order_number")


@admin.register(Refund)
class RefundAdmin(ReadOnlyAdmin):
    list_display = ("created_at", "payment", "amount", "reason", "status", "response_code")
    list_filter = ("status", "reason")
    search_fields = ("payment__order_number", "payment__title")
    list_select_related = ("payment",)
