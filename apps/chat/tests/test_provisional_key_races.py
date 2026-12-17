"""The provisional key against a cut, with real transactions in two sessions. A send with the provisional key that waits
for the lock of a cut (a send without a key, a confirmation) finds nothing once the cut commits; a read and a file
download that found the conversation just before the cut bring nothing of it."""

import base64

import pytest
from live.errors import NotFound
from live.operations import get

from apps.chat.models import Attachment, Conversation, Message
from apps.chat.schemas.public import PublicAttachmentIn, PublicMessagesIn
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, Browser, key_of

__all__ = ["plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room", "hub_files")]

CARMEN = "carmen@correo.example"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(b"\xff\xd8JPG").decode()}


def locks_the_conversation(sql: str) -> bool:
    return 'FROM "chat_conversation"' in sql and "FOR UPDATE" in sql


def started() -> str:
    return Browser().send("Hola", email=CARMEN, attachments=[PHOTO]).key


def impostor_writes(key: str):
    return lambda: Browser(address="192.0.2.66").send("Escribo con la provisional", key=key)


def test_a_send_with_the_provisional_key_waiting_for_a_send_without_a_key_finds_nothing():
    key = started()

    with meanwhile(locks_the_conversation, impostor_writes(key)) as outcome:
        Browser(address="198.51.100.9").send("Soy Carmen", email=CARMEN)

    assert isinstance(outcome[0], NotFound), outcome[0]
    assert not Message.objects.filter(text="Escribo con la provisional").exists()


def test_a_send_with_the_provisional_key_waiting_for_the_confirmation_finds_nothing():
    key = started()
    token = key_of(Conversation.objects.get())

    with meanwhile(locks_the_conversation, impostor_writes(key)) as outcome:
        Browser(address="198.51.100.9").call("chat.public.confirm", {"key": token})

    assert isinstance(outcome[0], NotFound), outcome[0]
    assert not Message.objects.filter(text="Escribo con la provisional").exists()


def test_a_send_without_a_key_waiting_for_one_with_the_provisional_key_cuts_it_after():
    key = started()

    with meanwhile(locks_the_conversation, lambda: Browser(address="198.51.100.9").send("Soy Carmen", email=CARMEN)) as outcome:
        Browser(address="192.0.2.66").send("Antes del corte", key=key)

    assert not isinstance(outcome[0], Exception), outcome[0]
    assert Conversation.objects.get().provisional_hash == ""
    with pytest.raises(NotFound):
        Browser().call("chat.public.messages", {"key": key})


def first_select_of_the_conversation(sql: str) -> bool:
    return 'FROM "chat_conversation"' in sql and "FOR UPDATE" not in sql


def test_a_read_that_found_the_conversation_before_the_cut_shows_nothing_of_after():
    key = started()
    ctx = Browser().ctx()

    def victim_writes():
        return Browser(address="198.51.100.9").send("Soy la dueña", email=CARMEN, attachments=[PHOTO])

    with meanwhile(first_select_of_the_conversation, victim_writes) as outcome:
        page = get("chat.public.messages").fn(ctx, PublicMessagesIn(key=key))

    assert not isinstance(outcome[0], Exception), outcome[0]
    assert Conversation.objects.get().provisional_hash == ""
    assert page["messages"] == []


def test_a_file_download_that_found_the_conversation_just_before_the_cut_brings_nothing():
    key = started()
    before = Attachment.objects.get()
    ctx = Browser().ctx()

    def victim_writes():
        return Browser(address="198.51.100.9").send("Soy la dueña", email=CARMEN)

    with meanwhile(first_select_of_the_conversation, victim_writes) as outcome:
        with pytest.raises(NotFound):
            get("chat.public.attachment").fn(ctx, PublicAttachmentIn(key=key, attachment_id=before.id))

    assert not isinstance(outcome[0], Exception), outcome[0]
    assert Conversation.objects.get().provisional_hash == ""
