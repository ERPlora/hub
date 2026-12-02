"""``base.internal_business.business_call``: a signed call of erplora.com run on the business its body names, shared by
the doors of WhatsApp and of the support chat. Their own tests walk it whole; here, what a door adds to it."""

import pytest
from django.http import HttpRequest
from live.context import Scope

from base import internal, internal_business
from base.tenancy import context
from base.tenancy.tests.business import A, HUB_DB

pytestmark = HUB_DB


@pytest.fixture
def ran(monkeypatch):
    """The operations that ran: their name, what they were given and the business they ran in."""
    calls = []

    def operation(name, body, ctx):
        calls.append((name, body, context.current_hub().slug, ctx.scope))
        return None, internal.refuse(418, "probe", "reached")

    monkeypatch.setattr(internal_business, "_operation_call", operation)
    return calls


def request_of(body: bytes) -> HttpRequest:
    request = HttpRequest()
    request._body = body
    return request


def test_the_operation_runs_inside_the_named_business_with_the_rest_of_the_body(hub_a, ran):
    answer = internal_business.business_call(request_of(b'{"hub": "tenant-a", "id": 7}'), "shop.item.take")

    assert answer.status_code == 418
    assert ran == [("shop.item.take", {"id": 7}, A.key, Scope("host", A.key))]


def test_what_the_door_asks_of_the_business_goes_before_its_operation_and_inside_it(hub_a, ran):
    asked = []

    def closed(scope):
        asked.append((scope, context.current_hub().slug))
        return internal.refuse(404, "app_inactive", "Off.")

    answer = internal_business.business_call(request_of(b'{"hub": "tenant-a"}'), "shop.item.take", refused_by=closed)

    assert answer.status_code == 404
    assert asked == [(Scope("host", A.key), A.key)]
    assert ran == []


@pytest.mark.parametrize("body", [b"[]", b"not json", b'"tenant-a"'])
def test_a_body_that_is_no_object_is_422(hub_a, ran, body):
    assert internal_business.business_call(request_of(body), "shop.item.take").status_code == 422
    assert ran == []
