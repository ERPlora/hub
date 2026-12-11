"""Django admin of Sales orders: the orders and their lines, for the platform's staff to look at. An order changes only
through its operations, with their events: the admin shows it and changes nothing."""

from django.contrib import admin
from django.test import RequestFactory

from apps.sales_order.admin import SalesOrderAdmin, SalesOrderLineInline
from apps.sales_order.models import SalesOrder


def test_the_orders_are_registered_read_only_with_their_lines():
    registered = admin.site._registry[SalesOrder]
    assert isinstance(registered, SalesOrderAdmin)
    assert registered.list_display == ("number", "customer_name", "status", "delivery_date", "total_amount", "created_at")
    assert registered.inlines == [SalesOrderLineInline]
    request = RequestFactory().get("/admin/")
    for permission in (registered.has_add_permission, registered.has_change_permission, registered.has_delete_permission):
        assert permission(request) is False
    inline = SalesOrderLineInline(SalesOrder, admin.site)
    assert (inline.has_add_permission(request, None), inline.has_change_permission(request), inline.has_delete_permission(request)) == (
        False,
        False,
        False,
    )
