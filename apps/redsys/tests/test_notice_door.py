"""Redsys's notice by the hub's door for signed notices (``POST /p/<slug>/notify/redsys.payment.notify``), as Redsys's
server posts it: a form with no session, cookie nor CSRF token, on the business's own host."""

from urllib.parse import urlencode

import pytest
from django.test import Client

from apps.redsys.models import Payment
from apps.sale.models.sales import Sale
from base.tests.test_public_door import B_HOST, turn_off

from .conftest import HOST, HUB_DB, A, B, notice_of, settings_saved, started

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_a", "hub_b")]

FORM = "application/x-www-form-urlencoded"


@pytest.fixture
def payment() -> Payment:
    settings_saved(table_payments=True)
    return started(1050, 1500)[0]


def post(fields: dict, *, slug: str = A.key, host: str = HOST):
    sender = Client(enforce_csrf_checks=True)
    return sender.post(f"/p/{slug}/notify/redsys.payment.notify", urlencode(fields), content_type=FORM, HTTP_HOST=host)


def test_redsys_s_signed_notice_charges_the_check(payment):
    response = post(notice_of(payment))
    assert (response.status_code, response.json()) == (200, {"id": str(payment.id), "status": "paid"})
    assert Sale.objects.get().idempotency_key == str(payment.id)


def test_a_notice_another_key_signed_is_refused_and_changes_nothing(payment):
    response = post(notice_of(payment, key="Mk9m98IfEblmPfrpsawt7BmxObt98Jev"))
    assert (response.status_code, response.json()["error"]["code"]) == (403, "redsys.notice_refused")
    assert Payment.objects.get().status == "unconfirmed" and not Sale.objects.exists()


def test_posted_to_another_business_it_charges_nothing_in_this_one(payment):
    assert post(notice_of(payment), slug=B.key, host=B_HOST).status_code == 403
    assert Payment.objects.get().status == "unconfirmed" and not Sale.objects.exists()


def test_with_the_app_off_the_payment_is_left_for_a_person_to_decide(payment, hub_a):
    turn_off(hub_a, "redsys")
    assert post(notice_of(payment)).status_code == 404
    assert Payment.objects.get().status == "unconfirmed"
