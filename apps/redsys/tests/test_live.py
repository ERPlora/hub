"""Redsys's live query: the settings follow their own changes, a screen open on them never hears the key, and only the
business that saved them hears anything."""

import pytest
from asgiref.sync import sync_to_async
from django.db import close_old_connections
from django.test import RequestFactory
from live.executor import Stream, Subscription, executor
from live.live_registry import live_registry
from live.operations import get

from apps.redsys import events
from apps.redsys.models import Settings
from apps.sale.tests.conftest import db_dsn
from apps.flow.tests.test_relay import heard, listen
from base.operations import HubContextBuilder
from base.tenancy.context import use_hub

from .conftest import HOST, HUB_DB_COMMITTED, SECRET, A, B, run, settings_saved

__all__ = ["db_dsn", "listen"]


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_only_the_settings_are_followed_and_by_their_own_event():
    followed = {name: on for name, on in live_registry.subscribable.items() if name.startswith("redsys.")}
    assert followed == {"redsys.settings.get": [events.SETTINGS_UPDATED]}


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
