"""A customer's message on the chat page: the first, with their email, starts a conversation and remembers the device;
the next ones go in it. Each is kept once by its key, within the limits, with its files in the business's file store."""

import base64
import uuid

import pytest
from django.core.files.storage import storages
from live.errors import Conflict, InvalidPayload, NotFound, OperationError
from live.operations import INTERNAL, get

from apps.chat import events
from apps.chat.keys import hash_key, key_for
from apps.chat.models import Attachment, Conversation, Device, DeviceConversation, Message, Settings
from apps.chat.schemas.public import PublicSendIn, PublicSentOut
from apps.chat.services import sending
from apps.customer.models import Customer
from base.operations import hub_id
from base.storage import hub_prefix

from .conftest import HUB_DB, A, Browser, kept_cookie, named, run
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
JPEG = b"\xff\xd8JPG"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(JPEG).decode()}
OTHER_DEVICE = "198.51.100.9"


def test_declaration():
    op = get("chat.public.send")
    assert (op.kind, op.permission, op.input, op.output) == ("command", "chat.public", PublicSendIn, PublicSentOut)
    assert op.ai_spec() == INTERNAL


# The first message


def test_the_first_message_starts_an_open_unread_conversation_in_the_visitor_s_language():
    sent = Browser(language="es").send("¿Tenéis hueco el sábado?", email=CARMEN)
    chat = Conversation.objects.get()
    message = Message.objects.get()
    assert sent.conversation_id == chat.id
    assert (chat.email, chat.language, chat.status, chat.customer) == (CARMEN, "es", "open", None)
    assert chat.token_hash == hash_key(key_for(chat.id))
    assert (message.author, message.author_name, message.text) == ("customer", "", "¿Tenéis hueco el sábado?")
    assert chat.unread_since == chat.last_message_at == message.created_at
    assert chat.last_message_preview == "¿Tenéis hueco el sábado?"
    assert (sent.message.id, sent.message.author, sent.message.attachments) == (message.id, "customer", [])


def test_a_language_the_page_does_not_speak_starts_it_in_english():
    Browser(language="fr").send(email=CARMEN)
    assert Conversation.objects.get().language == "en"


def test_the_first_message_remembers_the_device_with_its_conversation():
    browser = Browser()
    sent = browser.send(email=CARMEN)
    assert Device.objects.get().key_hash == hash_key(browser.device)
    assert DeviceConversation.objects.get().conversation_id == sent.conversation_id
    ctx = browser.ctx()
    run("chat.public.send", {"text": "Otra", "client_key": str(uuid.uuid4()), "conversation_id": str(sent.conversation_id)}, ctx)
    assert kept_cookie(ctx) is None
    assert Device.objects.count() == 1


def test_the_events_carry_ids_and_nothing_of_the_customer():
    sent = Browser().send(email=CARMEN)
    message = Message.objects.get()
    assert recorded(events.CONVERSATION_STARTED) == [{"id": str(sent.conversation_id)}]
    assert recorded(events.MESSAGE_RECEIVED) == [{"id": str(message.id), "conversation_id": str(sent.conversation_id)}]


def test_the_first_message_needs_the_email():
    with pytest.raises(InvalidPayload) as refused:
        Browser().send()
    assert set(refused.value.fields) == {"email"}
    assert not Conversation.objects.exists()


# The card of Clients


def test_a_conversation_is_joined_to_the_only_live_card_with_its_email_whatever_its_capitals():
    card = Customer.objects.create(name="Carmen Ruiz", email="Carmen@Correo.example")
    Browser().send(email=CARMEN)
    assert Conversation.objects.get().customer == card


def test_with_two_cards_of_that_email_the_conversation_has_none_and_no_card_is_made():
    Customer.objects.create(name="Carmen Ruiz", email=CARMEN)
    Customer.objects.create(name="Carmen R.", email=CARMEN)
    Browser().send(email=CARMEN)
    assert Conversation.objects.get().customer is None
    assert Customer.objects.count() == 2


# The next messages


def test_the_next_messages_go_in_the_same_conversation_and_reopen_it():
    browser = Browser()
    first = browser.send("Hola", email=CARMEN)
    Conversation.objects.update(status="closed", unread_since=None)
    browser.send("¿Seguís ahí?", conversation_id=str(first.conversation_id))
    chat = Conversation.objects.get()
    assert (chat.status, chat.last_message_preview) == ("open", "¿Seguís ahí?")
    assert chat.unread_since == Message.objects.get(text="¿Seguís ahí?").created_at
    assert chat.messages.count() == 2


def test_an_unread_conversation_keeps_its_first_unread_message():
    browser = Browser()
    first = browser.send("Hola", email=CARMEN)
    since = Conversation.objects.get().unread_since
    browser.send("¿Seguís ahí?", conversation_id=str(first.conversation_id))
    assert Conversation.objects.get().unread_since == since


def test_a_device_writes_only_in_the_conversations_it_holds():
    first = Browser().send(email=CARMEN)
    with pytest.raises(NotFound) as refused:
        Browser(address=OTHER_DEVICE).send(conversation_id=str(first.conversation_id))
    assert refused.value.code == "chat.conversation_not_found"
    assert Message.objects.count() == 1


def test_a_closed_chat_takes_no_message_and_says_so_in_the_visitor_s_language():
    Settings.objects.create(is_open=False)
    with pytest.raises(Conflict) as refused:
        Browser(language="es").send(email=CARMEN)
    assert (refused.value.code, refused.value.message) == ("chat.closed", "Este chat no está disponible.")
    assert not Conversation.objects.exists()


# Once


def test_a_retry_keeps_the_message_once_and_tells_nobody_again():
    browser = Browser()
    payload = {"text": "Hola", "email": CARMEN, "client_key": str(uuid.uuid4())}
    first = browser.call("chat.public.send", payload)
    again = browser.call("chat.public.send", payload)
    assert (again.conversation_id, again.message.id) == (first.conversation_id, first.message.id)
    assert (Message.objects.count(), Conversation.objects.count()) == (1, 1)
    assert len(recorded(events.MESSAGE_RECEIVED)) == 1


def test_a_retry_whose_first_answer_was_lost_gives_the_browser_its_conversation():
    lost = Browser()
    payload = {"text": "Hola", "email": CARMEN, "client_key": str(uuid.uuid4())}
    run("chat.public.send", payload, lost.ctx())
    again = lost.call("chat.public.send", payload)
    assert lost.device
    assert [row.id for row in lost.call("chat.public.conversations").conversations] == [again.conversation_id]


# Files


@pytest.mark.usefixtures("hub_files")
def test_the_files_of_a_message_are_kept_in_the_business_s_file_store():
    sent = Browser().send("Este color", email=CARMEN, attachments=[PHOTO])
    file = Attachment.objects.get()
    assert (file.name, file.content_type, file.size, file.file_key) == ("color.jpg", "image/jpeg", 5, f"chat/{file.id}")
    with storages["hub_files"].open(f"{hub_prefix(hub_id(A))}/chat/{file.id}") as kept:
        assert kept.read() == JPEG
    assert [(f.id, f.name, f.size) for f in sent.message.attachments] == [(file.id, "color.jpg", 5)]


@pytest.mark.usefixtures("hub_files")
def test_a_message_of_files_alone_shows_their_names_in_the_list():
    Browser().send("", email=CARMEN, attachments=[PHOTO, {**PHOTO, "name": "otro.jpg"}])
    assert Conversation.objects.get().last_message_preview == "color.jpg, otro.jpg"


@pytest.mark.usefixtures("hub_files")
def test_files_past_the_plans_space_are_refused_with_the_chat_s_own_words(monkeypatch):
    from base.queries import files

    monkeypatch.setattr(files, "space_limit", lambda ctx: 1)
    with pytest.raises(InvalidPayload) as refused:
        Browser(language="es").send(email=CARMEN, attachments=[PHOTO])
    expected = "No se pueden recibir archivos en este chat ahora mismo. Manda el mensaje sin ellos."
    assert refused.value.fields == {"attachments": expected}
    assert not Message.objects.exists()


@pytest.mark.usefixtures("hub_files")
def test_a_file_store_that_fails_keeps_nothing(monkeypatch):
    def refuse(*args, **kwargs):
        raise OSError("the store is down")

    monkeypatch.setattr(storages["hub_files"], "save", refuse)
    with pytest.raises(OperationError) as refused:
        Browser().send(email=CARMEN, attachments=[PHOTO])
    assert (refused.value.status, refused.value.code) == (503, "chat.file_not_kept")
    assert not Message.objects.exists()


# The limits


def test_a_device_that_writes_too_much_waits(monkeypatch):
    monkeypatch.setattr(sending, "VISITOR_MESSAGES", 2)
    browser = Browser()
    first = browser.send(email=CARMEN)
    browser.send("Dos", conversation_id=str(first.conversation_id))
    with pytest.raises(OperationError) as refused:
        browser.send("Tres", conversation_id=str(first.conversation_id))
    assert (refused.value.status, refused.value.code) == (429, "chat.too_many_messages")
    assert Message.objects.count() == 2
    Browser(address=OTHER_DEVICE).send("Otro dispositivo", email=CARMEN)


def test_a_device_starts_few_conversations_an_hour(monkeypatch):
    monkeypatch.setattr(sending, "VISITOR_CONVERSATIONS", 1)
    browser = Browser()
    browser.send(email=CARMEN)
    with pytest.raises(OperationError) as refused:
        browser.send(email=CARMEN)
    assert refused.value.code == "chat.too_many_messages"


def test_a_business_flooded_with_messages_waits(monkeypatch):
    monkeypatch.setattr(sending, "BUSINESS_MESSAGES", 1)
    named("Salón Aurora")
    Browser().send(email=CARMEN)
    with pytest.raises(OperationError) as refused:
        Browser(language="es", address=OTHER_DEVICE).send(email=CARMEN)
    assert (refused.value.status, refused.value.code) == (429, "chat.busy")
    assert refused.value.message.startswith("Salón Aurora está recibiendo muchos mensajes")
