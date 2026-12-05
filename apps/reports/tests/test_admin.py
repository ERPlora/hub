"""Django admin of Reports, read only: support sees a business's reports and their blocks, and changes nothing."""

import pytest
from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import RequestFactory

from apps.reports.admin import BlockInline, ReportAdmin
from apps.reports.models import Block, Report

from .conftest import HUB_DB


@pytest.fixture
def staff_request(db):
    request = RequestFactory().get("/admin/")
    request.user = get_user_model().objects.create_superuser(username="root", password="pw", email="root@example.com")
    return request


def test_reports_are_registered_with_their_blocks_inline():
    assert isinstance(admin.site._registry[Report], ReportAdmin)
    assert ReportAdmin.inlines == [BlockInline]
    assert Block not in admin.site._registry


@HUB_DB
def test_nobody_adds_changes_or_deletes_from_the_admin(staff_request):
    for model_admin in (admin.site._registry[Report], BlockInline(Report, admin.site)):
        assert model_admin.has_view_permission(staff_request) is True
        assert model_admin.has_add_permission(staff_request, None) is False
        assert model_admin.has_change_permission(staff_request) is False
        assert model_admin.has_delete_permission(staff_request) is False
