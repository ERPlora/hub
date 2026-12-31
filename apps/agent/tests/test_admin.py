"""The Django admin shows where the agent works and changes nothing."""

import pytest
from django.contrib import admin
from django.test import RequestFactory

from apps.agent.models import Assignment, Settings


@pytest.mark.parametrize(
    ("model", "columns"), [(Assignment, ("app", "assigned", "created_at")), (Settings, ("level", "updated_at", "updated_by"))]
)
def test_what_the_business_chose_is_read_only(model, columns):
    registered = admin.site._registry[model]
    assert registered.list_display == columns
    request = RequestFactory().get("/admin/")
    for permission in (registered.has_add_permission, registered.has_change_permission, registered.has_delete_permission):
        assert permission(request) is False
