"""A customer's message on the chat page: the first, with their email, starts a conversation and gives the key the page
keeps; the next ones carry it and go in that conversation. Each is kept once by its own key, within the limits, with
its files in the business's file store."""

import base64
import datetime as dt
import uuid

import pytest
from django.core.files.storage import storages
from django.db import IntegrityError
from live.errors import Conflict, InvalidPayload, NotFound, OperationError
from live.operations import INTERNAL, get

from apps.chat import events
from apps.chat.keys import hash_key, key_for, provisional_key
from apps.chat.models import Attachment, Conversation, Message, Settings
from apps.chat.schemas.public import PublicSendIn, PublicSentOut
from apps.chat.services import sending
from apps.customer.models import Customer
from base.operations import hub_id
from base.storage import hub_prefix

from .conftest import HUB_DB, NOON, A, Browser, named, run
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
LUCIA = "lucia@correo.example"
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
    assert (chat.email, chat.language, chat.status, chat.customer) == (CARMEN, "es", "open", None)
    assert (message.author, message.author_name, message.text) == ("customer", "", "¿Tenéis hueco el sábado?")
    assert chat.unread_since == chat.last_message_at == message.created_at
    assert chat.last_message_preview == "¿Tenéis hueco el sábado?"
    assert (sent.message.id, sent.message.author, sent.message.attachments) == (message.id, "customer", [])


def test_the_conversation_keeps_the_email_as_the_chat_compares_it():
    Browser().send(email="  Carmen@Correo.EXAMPLE ")
    assert Conversation.objects.get().email == CARMEN


def test_a_language_the_page_does_not_speak_starts_it_in_english():
    Browser(language="fr").send(email=CARMEN)
    assert Conversation.objects.get().language == "en"


def test_the_first_message_gives_a_provisional_key_and_only_the_hashes_of_the_keys_are_kept():
    sent = Browser().send(email=CARMEN)
    chat = Conversation.objects.get()
    assert sent.key == provisional_key(chat.id) != key_for(hub_id(A), CARMEN)
    assert (chat.token_hash, chat.provisional_hash) == (hash_key(key_for(hub_id(A), CARMEN)), hash_key(sent.key))
    again = Browser(address=OTHER_DEVICE).send("Otra", key=sent.key)
    assert again.key == sent.key
    assert (Conversation.objects.count(), chat.messages.count()) == (1, 2)


def test_an_email_whose_conversation_was_erased_starts_another_whose_emails_carry_the_same_link():
    Browser().send(email=CARMEN)
    link = Conversation.objects.get().token_hash
    Conversation.objects.all().delete()
    again = Browser(address=OTHER_DEVICE).send("Otra vez", email=" Carmen@Correo.example")
    assert Conversation.objects.get().token_hash == link
    assert again.message.text == "Otra vez"


def test_a_conversation_the_code_of_before_signed_takes_its_email_s_key_and_its_browser_keeps_its_own():
    Browser().send(email=CARMEN)
    chat = Conversation.objects.get()
    before = provisional_key(chat.id)
    Conversation.objects.update(token_hash=hash_key(before), provisional_hash="")
    again = Browser().send("Sigo aquí", key=before)
    assert again.key == before
    chat.refresh_from_db()
    assert (chat.token_hash, chat.provisional_hash) == (hash_key(key_for(hub_id(A), CARMEN)), hash_key(before))
    assert len(Browser().call("chat.public.messages", {"key": before}).messages) == 2


def test_the_events_carry_ids_and_nothing_of_the_customer():
    Browser().send(email=CARMEN)
    message = Message.objects.get()
    assert recorded(events.CONVERSATION_STARTED) == [{"id": str(message.conversation_id)}]
    assert recorded(events.MESSAGE_RECEIVED) == [{"id": str(message.id), "conversation_id": str(message.conversation_id)}]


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
    browser.send("¿Seguís ahí?", key=first.key)
    chat = Conversation.objects.get()
    assert (chat.status, chat.last_message_preview) == ("open", "¿Seguís ahí?")
    assert chat.unread_since == Message.objects.get(text="¿Seguís ahí?").created_at
    assert chat.messages.count() == 2


def test_an_unread_conversation_keeps_its_first_unread_message():
    browser = Browser()
    first = browser.send("Hola", email=CARMEN)
    since = Conversation.objects.get().unread_since
    browser.send("¿Seguís ahí?", key=first.key)
    assert Conversation.objects.get().unread_since == since


def test_a_key_that_opens_nothing_takes_no_message_and_says_so_in_the_visitor_s_language():
    Browser().send(email=CARMEN)
    with pytest.raises(NotFound) as refused:
        Browser(language="es").send(key=key_for(uuid.uuid7(), CARMEN), email=CARMEN)
    assert refused.value.code == "chat.conversation_not_found"
    assert refused.value.message == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
    assert (Conversation.objects.count(), Message.objects.count()) == (1, 1)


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
    assert (again.key, again.message.id) == (first.key, first.message.id)
    assert (Message.objects.count(), Conversation.objects.count()) == (1, 1)
    assert len(recorded(events.MESSAGE_RECEIVED)) == 1


def test_a_retry_whose_first_answer_was_lost_gets_the_conversation_s_key_for_a_few_minutes(clock):
    payload = {"text": "Hola", "email": CARMEN, "client_key": str(uuid.uuid4())}
    run("chat.public.send", payload, Browser().ctx())

    clock(NOON + sending.RETRY_WINDOW)
    assert Browser().call("chat.public.send", payload).key == provisional_key(Conversation.objects.get().id)
    clock(NOON + sending.RETRY_WINDOW + dt.timedelta(seconds=1))
    late = Browser().call("chat.public.send", payload)
    assert (late.key, late.message) == ("", None)
    assert Message.objects.count() == 1


def test_a_retry_with_a_key_after_a_clash_goes_in_that_key_s_conversation_not_the_email_s(monkeypatch):
    Browser().send(email=CARMEN)
    own = Browser(address=OTHER_DEVICE).send("Soy Luis", email=LUCIA)
    received, clashed = sending._received, []

    def clashes_once(conversation, message, names):
        if not clashed:
            clashed.append(True)
            raise IntegrityError("the same message at the same moment")
        return received(conversation, message, names)

    monkeypatch.setattr(sending, "_received", clashes_once)
    sent = Browser(address=OTHER_DEVICE).send("Otra", key=own.key, email=CARMEN)

    assert (sent.key, sent.message.text) == (own.key, "Otra")
    assert Message.objects.get(text="Otra").conversation.email == LUCIA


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


@pytest.mark.usefixtures("store_refuses")
def test_a_file_store_that_fails_keeps_nothing():
    with pytest.raises(OperationError) as refused:
        Browser().send(email=CARMEN, attachments=[PHOTO])
    assert (refused.value.status, refused.value.code) == (503, "chat.file_not_kept")
    assert not Message.objects.exists()


# The limits


def test_a_device_that_writes_too_much_waits(monkeypatch):
    monkeypatch.setattr(sending, "VISITOR_MESSAGES", 2)
    browser = Browser()
    first = browser.send(email=CARMEN)
    browser.send("Dos", key=first.key)
    with pytest.raises(OperationError) as refused:
        browser.send("Tres", key=first.key)
    assert (refused.value.status, refused.value.code) == (429, "chat.too_many_messages")
    assert Message.objects.count() == 2
    Browser(address=OTHER_DEVICE).send("Otro dispositivo", email=CARMEN)


def test_a_device_writes_few_messages_without_a_key_an_hour(monkeypatch):
    monkeypatch.setattr(sending, "VISITOR_CONVERSATIONS", 2)
    browser = Browser()
    browser.send(email=CARMEN)
    browser.send(email=CARMEN)
    with pytest.raises(OperationError) as refused:
        browser.send(email=LUCIA)
    assert refused.value.code == "chat.too_many_messages"
    assert Conversation.objects.count() == 1


def test_a_business_flooded_with_messages_waits(monkeypatch):
    monkeypatch.setattr(sending, "BUSINESS_MESSAGES", 1)
    named("Salón Aurora")
    Browser().send(email=CARMEN)
    with pytest.raises(OperationError) as refused:
        Browser(language="es", address=OTHER_DEVICE).send(email=CARMEN)
    assert (refused.value.status, refused.value.code) == (429, "chat.busy")
    assert refused.value.message.startswith("Salón Aurora está recibiendo muchos mensajes")
