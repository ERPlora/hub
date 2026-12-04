"""Chat's models: one row of settings at most, pointing at an inbox account; one row per chat conversation, keyed by
the hash of its key and gone with the inbox's conversation."""

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.chat.models import Conversation, Settings
from apps.email_inbox.tests.conftest import make_account, make_conversation

from .conftest import HUB_DB

pytestmark = HUB_DB


def test_settings_default_to_no_account_and_the_website_button_shown():
    settings = Settings.objects.create()
    settings.refresh_from_db()
    assert (settings.account, settings.website_button, settings.updated_by) == (None, True, "")
    assert settings.pk.version == 7


def test_there_is_one_row_of_settings_at_most():
    Settings.objects.create()
    with pytest.raises(IntegrityError), atomic():
        Settings.objects.create()


def test_disconnecting_the_account_leaves_the_settings_without_one():
    account = make_account()
    settings = Settings.objects.create(account=account)
    account.delete()
    settings.refresh_from_db()
    assert settings.account is None


def test_a_conversation_goes_with_its_inbox_conversation():
    inbox = make_conversation(make_account())
    chat = Conversation.objects.create(inbox_conversation=inbox, token_hash="a" * 64, language="es")
    assert chat.pk.version == 7
    assert chat.started_at is not None
    inbox.delete()
    assert not Conversation.objects.exists()


def test_an_inbox_conversation_has_one_chat_conversation_and_a_key_opens_one():
    account = make_account()
    first, second = make_conversation(account), make_conversation(account, "luis@cliente.example")
    Conversation.objects.create(inbox_conversation=first, token_hash="a" * 64, language="en")
    with pytest.raises(IntegrityError), atomic():
        Conversation.objects.create(inbox_conversation=first, token_hash="b" * 64, language="en")
    with pytest.raises(IntegrityError), atomic():
        Conversation.objects.create(inbox_conversation=second, token_hash="a" * 64, language="en")
