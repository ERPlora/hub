"""A customer's device on the chat page: remembered by the cookie the Hub leaves it, which only names the conversations
the device started or opened with an email's link."""

import uuid

import pytest
from live.context import OperationContext
from live.errors import NotFound

from apps.chat.keys import COOKIE_AGE, hash_key
from apps.chat.models import Conversation, Device, DeviceConversation
from apps.chat.queries.devices import device_of, held
from apps.chat.services.devices import hold, remembered

from .conftest import HUB_DB, A, kept_cookie, visitor

pytestmark = HUB_DB


def conversation() -> Conversation:
    return Conversation.objects.create(email="carmen@correo.example", token_hash=uuid.uuid4().hex * 2, language="es")


def test_a_browser_without_the_cookie_or_with_an_unknown_one_has_no_device():
    Device.objects.create(key_hash=hash_key("known"))
    without_request = OperationContext(scope=A, actor=None, permissions=frozenset({"chat.public"}))
    assert device_of(without_request) is None
    assert device_of(visitor()) is None
    assert device_of(visitor(device="unknown")) is None
    assert device_of(visitor(device="known")) == Device.objects.get()


def test_a_new_browser_is_remembered_with_a_cookie_of_six_months():
    ctx = visitor()
    device = remembered(ctx)
    key, age = kept_cookie(ctx)
    assert (device.key_hash, age) == (hash_key(key), COOKIE_AGE)


def test_a_remembered_browser_keeps_its_device_and_gets_no_new_cookie():
    known = Device.objects.create(key_hash=hash_key("known"))
    ctx = visitor(device="known")
    assert remembered(ctx) == known
    assert kept_cookie(ctx) is None
    assert Device.objects.count() == 1


def test_a_device_sees_only_the_conversations_it_holds():
    mine, theirs = conversation(), conversation()
    device = Device.objects.create(key_hash=hash_key("known"))
    hold(device, mine)
    hold(device, mine)
    assert DeviceConversation.objects.count() == 1
    assert held(visitor(device="known"), mine.id) == mine
    for ctx, asked in ((visitor(device="known"), theirs.id), (visitor(), mine.id), (visitor(device="known"), uuid.uuid7())):
        with pytest.raises(NotFound) as refused:
            held(ctx, asked)
        assert refused.value.code == "chat.conversation_not_found"

