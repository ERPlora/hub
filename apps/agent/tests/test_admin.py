"""The Django admin shows where the agent works and changes nothing."""

from django.contrib import admin
from django.test import RequestFactory

from apps.agent.models import Assignment


def test_the_assignments_are_read_only():
    registered = admin.site._registry[Assignment]
    assert registered.list_display == ("app", "assigned", "created_at")
    request = RequestFactory().get("/admin/")
    for permission in (registered.has_add_permission, registered.has_change_permission, registered.has_delete_permission):
        assert permission(request) is False
