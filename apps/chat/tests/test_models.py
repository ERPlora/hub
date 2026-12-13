"""Chat's models: one row of settings at most, open to customers by default; its own conversations, each with its
customer's email, the card it is joined to and its messages, files and the devices that hold it."""

import uuid

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.chat.models import Attachment, Conversation, Device, DeviceConversation, Message, Settings
from apps.customer.models import Customer

from .conftest import HUB_DB

pytestmark = HUB_DB


def conversation(email: str = "carmen@correo.example", **fields) -> Conversation:
    fields.setdefault("token_hash", uuid.uuid4().hex * 2)
    return Conversation.objects.create(email=email, language="es", **fields)


def message(chat: Conversation, author: str = Message.Author.CUSTOMER, **fields) -> Message:
    fields.setdefault("client_key", uuid.uuid4())
    return Message.objects.create(conversation=chat, author=author, text="Hola", **fields)


def test_settings_default_to_open_with_the_website_button_shown():
    settings = Settings.objects.create()
    settings.refresh_from_db()
    assert (settings.is_open, settings.website_button, settings.updated_by) == (True, True, "")
    assert settings.pk.version == 7


def test_open_is_the_database_s_default_too():
    # The code of before inserts settings without the column while a deploy migrates.
    assert Settings._meta.get_field("is_open").db_default is True


def test_there_is_one_row_of_settings_at_most():
    Settings.objects.create()
    with pytest.raises(IntegrityError), atomic():
        Settings.objects.create()


def test_a_conversation_starts_open_unread_by_nobody_and_never_emailed():
    chat = conversation()
    chat.refresh_from_db()
    assert chat.pk.version == 7
    assert (chat.status, chat.customer, chat.last_message_preview) == (Conversation.Status.OPEN, None, "")
    assert chat.started_at is not None and chat.last_message_at is not None and chat.updated_at is not None
    empty = (chat.unread_since, chat.customer_seen_at, chat.customer_emailed_until, chat.team_alerted_at)
    assert empty == (None, None, None, None)
    assert (chat.email_claimed_until, chat.alert_claimed_until) == (None, None)


def test_a_key_opens_one_conversation():
    chat = conversation()
    with pytest.raises(IntegrityError), atomic():
        conversation(token_hash=chat.token_hash)


def test_deleting_its_card_leaves_the_conversation_without_one():
    card = Customer.objects.create(name="Carmen Ruiz", email="carmen@correo.example")
    chat = conversation(customer=card)
    card.delete()
    chat.refresh_from_db()
    assert chat.customer is None


def test_a_message_is_kept_once_by_its_key():
    chat = conversation()
    kept = message(chat)
    assert (kept.author, kept.author_name, kept.created_at is not None) == ("customer", "", True)
    with pytest.raises(IntegrityError), atomic():
        message(chat, client_key=kept.client_key)


def test_a_conversation_goes_with_its_messages_their_files_and_the_devices_that_held_it():
    chat = conversation()
    sent = message(chat, author=Message.Author.TEAM, author_name="Marta")
    Attachment.objects.create(message=sent, name="foto.jpg", content_type="image/jpeg", size=3, file_key="chat/x")
    device = Device.objects.create(key_hash="d" * 64)
    DeviceConversation.objects.create(device=device, conversation=chat)
    chat.delete()
    assert not Message.objects.exists() and not Attachment.objects.exists()
    assert not DeviceConversation.objects.exists()
    assert Device.objects.get() == device


def test_a_device_holds_a_conversation_once_and_a_device_key_names_one_device():
    chat = conversation()
    device = Device.objects.create(key_hash="d" * 64)
    DeviceConversation.objects.create(device=device, conversation=chat)
    with pytest.raises(IntegrityError), atomic():
        DeviceConversation.objects.create(device=device, conversation=chat)
    with pytest.raises(IntegrityError), atomic():
        Device.objects.create(key_hash="d" * 64)
