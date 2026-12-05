"""Redsys's live queries: the settings follow their own changes and a screen open on them never hears the key; the list
and the detail of the online payments follow every change of a payment and of its refunds. Only the business where it
happened hears anything."""

import pytest
from asgiref.sync import sync_to_async
from django.db import close_old_connections
from django.test import RequestFactory
from live.executor import Stream, Subscription, executor
from live.live_registry import live_registry
from live.operations import get

from apps.redsys import events
from apps.redsys.models import Payment, Settings
from apps.sale.tests.conftest import db_dsn
from apps.flow.tests.test_relay import heard, listen
from base.tenancy.tests.business import factory_data_b
from base.operations import HubContextBuilder
from base.tenancy.context import use_hub

from .conftest import (
    DETAILS,
    HOST,
    HUB_DB_COMMITTED,
    SECRET,
    A,
    B,
    ctx_for,
    factory_data,
    notice_of,
    open_check,
    plan_with_room,
    run,
    sender,
    settings_saved,
    visitor,
)

__all__ = ["db_dsn", "factory_data", "factory_data_b", "listen", "plan_with_room"]


def test_the_registry_is_valid():
    assert live_registry.check() == []


#: Everything that changes a payment or one of its refunds: the list and the detail of the online payments follow it.
PAYMENT_EVENTS = [
    events.PAYMENT_STARTED,
    events.PAYMENT_PAID,
    events.PAYMENT_DECLINED,
    events.PAYMENT_TESTED,
    events.PAYMENT_RECEIPT_PRINTED,
    events.REFUND_REQUESTED,
    events.REFUND_DONE,
    events.REFUND_FAILED,
]


def test_the_settings_and_the_payments_are_followed_each_by_its_own_events():
    followed = {name: on for name, on in live_registry.subscribable.items() if name.startswith("redsys.")}
    assert followed == {
        "redsys.settings.get": [events.SETTINGS_UPDATED],
        "redsys.payment.list": PAYMENT_EVENTS,
        "redsys.payment.get": PAYMENT_EVENTS,
    }


def open_settings(make_user) -> Stream:
    """The stream the owner of business A opens on the settings screen."""
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user, request.LANGUAGE_CODE = make_user("olga", host=A.key, role="hub_owner"), "es"
    stream = Stream(HubContextBuilder().from_request(request))
    op = get("redsys.settings.get")
    stream.subs["settings"] = Subscription(id="settings", op=op, params=op.input.model_validate({}))
    return stream


async def in_thread(fn, *args, **more):
    def call():
        try:
            return fn(*args, **more)
        finally:
            close_old_connections()

    return await sync_to_async(call)()


@pytest.fixture
def fresh_executor():
    executor.reset()
    yield
    executor.reset()


def save_in(hub) -> str:
    """The settings saved in ``hub``, and what their key was sealed into."""
    with use_hub(hub):
        settings_saved()
        return Settings.objects.get().key_token


@HUB_DB_COMMITTED
async def test_a_screen_open_on_them_hears_the_key_is_saved_and_never_the_key(make_user, hub_a, fresh_executor):
    stream = await in_thread(open_settings, make_user)
    await executor.run_all(stream)
    first = stream.queue.get_nowait().decode()
    sealed = await in_thread(save_in, hub_a)
    await executor.run_all(stream)
    then = stream.queue.get_nowait().decode()
    assert '"key_saved":false' in first.replace(" ", "") and '"key_saved":true' in then.replace(" ", "")
    for frame in (first, then):
        assert SECRET not in frame and sealed not in frame


@HUB_DB_COMMITTED
def test_only_the_business_that_saved_them_hears_it(listen, hub_a, hub_b):
    on_a, on_b = listen(A), listen(B)
    run("redsys.settings.set_key", {"key": SECRET})
    assert events.SETTINGS_UPDATED in heard(on_a)
    assert heard(on_b, timeout=0.3) == set()


def open_payments(make_user) -> Stream:
    """The stream an employee of business A opens on the online payments."""
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user, request.LANGUAGE_CODE = make_user("ana", host=A.key, role="hub_employee"), "es"
    stream = Stream(HubContextBuilder().from_request(request))
    op = get("redsys.payment.list")
    stream.subs["payments"] = Subscription(id="payments", op=op, params=op.input.model_validate({}))
    return stream


def a_test_payment_in(hub, scope=A) -> None:
    """A test payment of a table of ``hub`` on the production Hub, confirmed by Redsys: it charges nothing."""
    owner = ctx_for(scope=scope)
    with use_hub(hub):
        run("redsys.settings.set_key", {"key": SECRET}, owner)
        run("redsys.settings.update", DETAILS | {"table_payments": True}, owner)
        order = open_check(1050, ctx=owner)
        start = {"order_id": str(order.id), "version": 1, "return_path": "/p/a/order/K7P2XQ"}
        payment = Payment.objects.get(pk=run("redsys.payment.start", start, visitor(scope)).id)
        run("redsys.payment.notify", notice_of(payment), sender(scope))


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("factory_data", "plan_with_room")
async def test_a_screen_open_on_the_payments_sees_a_test_payment_arrive(make_user, hub_a, on_production, fresh_executor):
    stream = await in_thread(open_payments, make_user)
    await executor.run_all(stream)
    first = stream.queue.get_nowait().decode()
    await in_thread(a_test_payment_in, hub_a)
    await executor.run_all(stream)
    then = stream.queue.get_nowait().decode().replace(" ", "")
    assert '"rows":[]' in first.replace(" ", "") and '"status":"test"' in then


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("factory_data_b", "plan_with_room")
def test_only_the_business_of_the_payment_hears_it_change(listen, hub_a, hub_b, on_production):
    on_a, on_b = listen(A), listen(B)
    a_test_payment_in(hub_b, B)
    assert events.PAYMENT_TESTED in heard(on_b)
    assert heard(on_a, timeout=0.3) == set()
