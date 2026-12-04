"""Django admin of Redsys: the settings without the key, the payments and the refunds, for the platform's staff to look
at and nothing else."""

import pytest
from django.contrib import admin
from django.test import RequestFactory

from apps.redsys.models import OrderCounter, Payment, Refund, Settings
from base.tenancy.tests.concurrency import PLATFORM_HOST

from .conftest import HUB_DB, SECRET, make_payment, make_refund, settings_saved

SHOWN = [Settings, Payment, Refund]


@pytest.mark.parametrize("model", SHOWN, ids=lambda model: model.__name__)
def test_the_staff_only_looks(model):
    request = RequestFactory().get("/admin/")
    registered = admin.site._registry[model]
    assert registered.has_add_permission(request) is False
    assert registered.has_change_permission(request) is False
    assert registered.has_delete_permission(request) is False


def test_the_counter_is_nobody_s_to_see():
    assert OrderCounter not in admin.site._registry


@HUB_DB
def test_the_lists_and_the_pages_open_and_never_show_the_key(hub_staff):
    settings_saved()
    settings = Settings.objects.get()
    payment = make_payment()
    refund = make_refund(payment)
    for row in (settings, payment, refund):
        path = f"/admin/redsys/{row._meta.model_name}/"
        for page in (path, f"{path}{row.pk}/change/"):
            response = hub_staff.get(page, HTTP_HOST=PLATFORM_HOST)
            assert response.status_code == 200, page
            assert settings.key_token not in response.content.decode(), page
            assert SECRET not in response.content.decode(), page
    page = hub_staff.get(f"/admin/redsys/settings/{settings.pk}/change/", HTTP_HOST=PLATFORM_HOST)
    assert "999008881" in page.content.decode()
    assert payment.order_number in hub_staff.get("/admin/redsys/payment/", HTTP_HOST=PLATFORM_HOST).content.decode()
