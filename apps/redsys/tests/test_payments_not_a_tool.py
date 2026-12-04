"""The payment's operations are the table's page's: no route of the API and no tool of the assistant, though the owner
and the administrator hold their permission, as they hold every permission."""

import pytest
from live.operations import INTERNAL, get

from apps.redsys.apps import NOTIFY, PAY
from base import assistant
from base.tests.assistant_context import owner_of_a
from base.tests.routes import published_routes

from .conftest import HOST, HUB_DB

PAYMENT_OPERATIONS = ["redsys.payment.offer", "redsys.payment.start", "redsys.payment.status", "redsys.payment.notify"]
#: What each asks: the table's page starts and follows a payment, Redsys's signed notice confirms it.
ASKS = {"redsys.payment.notify": NOTIFY}


@pytest.mark.parametrize("name", PAYMENT_OPERATIONS)
def test_each_asks_its_own_permission_and_is_neither_a_route_nor_a_tool(name):
    op = get(name)
    assert (op.permission, op.expose_api, op.ai) == (ASKS.get(name, PAY), False, INTERNAL)
    assert not assistant.tools.is_tool(op)


@HUB_DB
def test_the_owners_assistant_is_not_offered_them(make_user):
    owner = owner_of_a(make_user)
    assert {PAY, NOTIFY} <= owner.permissions
    assert set(assistant.tools.catalog(owner)).isdisjoint(PAYMENT_OPERATIONS)


@HUB_DB
def test_the_api_publishes_none_of_them(client):
    published = {operation for _method, _path, operation in published_routes(client, "redsys.", HOST)}
    assert published and published.isdisjoint(PAYMENT_OPERATIONS)
