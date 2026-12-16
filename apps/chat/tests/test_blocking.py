"""Blocking a visitor from their conversation (CHAT-F22): their email is kept, and neither that conversation nor anybody
who gives that email, whatever its capitals, can write on the chat page any more; the team still sees and answers it.
Unblocking it from the same conversation lets them write again."""

import base64
import uuid

import pytest
from django.core.files.storage import storages
from live.assistant import risk
from live.errors import NotFound, OperationError
from live.operations import INTERNAL, get

from apps.chat import events
from apps.chat.keys import key_for
from apps.chat.models import Attachment, BlockedEmail, Conversation, Message
from apps.chat.schemas import ConversationRef
from apps.chat.schemas.conversations import ConversationOut
from apps.chat.services import sending

from .conftest import HUB_DB, Browser, conversation, run, team
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
PHOTO = {"name": "color.jpg", "content_type": "image/jpeg", "data": base64.b64encode(b"\xff\xd8JPG").decode()}
CANNOT_WRITE_ES = "No puedes escribir en este chat."


def block(chat: Conversation, ctx=None) -> ConversationOut:
    return run("chat.conversation.block", {"conversation_id": str(chat.id)}, ctx or team())


def unblock(chat: Conversation, ctx=None) -> ConversationOut:
    return run("chat.conversation.unblock", {"conversation_id": str(chat.id)}, ctx or team())


def started(browser: Browser, email: str = CARMEN) -> tuple[str, Conversation]:
    """A conversation the browser started with ``email``, and the key its page keeps."""
    key = browser.send(email=email).key
    return key, Conversation.objects.get(email=email)


@pytest.mark.parametrize("name", ["chat.conversation.block", "chat.conversation.unblock"])
def test_declarations(name):
    op = get(name)
    assert (op.kind, op.permission, op.input, op.output, op.repeatable) == (
        "command", "chat.reply", ConversationRef, ConversationOut, True,
    )  # fmt: skip
    # A person of the team blocks a visitor, never the assistant or an automation alone.
    assert (op.ai_spec(), risk(op)) == (INTERNAL, "high")


# The team's side


def test_blocking_keeps_the_email_with_who_and_when_and_the_conversation_says_so():
    chat = conversation(CARMEN)

    blocked = block(chat, team(actor="marta"))

    kept = BlockedEmail.objects.get()
    assert (kept.email, kept.blocked_by, kept.blocked_at is not None) == (CARMEN, "marta", True)
    assert blocked.blocked is True
    assert run("chat.conversation.get", {"conversation_id": str(chat.id)}, team()).blocked is True
    assert recorded(events.CONVERSATION_BLOCKED) == [{"id": str(chat.id)}]


def test_every_conversation_of_that_email_whatever_its_capitals_shows_blocked_in_the_list():
    chat = conversation(CARMEN)
    conversation("Carmen@Correo.Example")
    conversation("luis@correo.example")

    block(chat)

    rows = run("chat.conversation.list", {}, team()).rows
    assert sorted((row.email, row.blocked) for row in rows) == [
        ("Carmen@Correo.Example", True),
        ("carmen@correo.example", True),
        ("luis@correo.example", False),
    ]


def test_blocking_again_or_from_another_conversation_of_the_email_keeps_one_and_tells_nobody():
    chat = conversation(CARMEN)
    other = conversation(CARMEN.upper())

    block(chat)
    block(chat)
    again = block(other)

    assert again.blocked is True
    assert BlockedEmail.objects.count() == 1
    assert len(recorded(events.CONVERSATION_BLOCKED)) == 1


def test_unblocking_lets_the_email_go_from_any_of_its_conversations_and_unblocking_again_tells_nobody():
    chat = conversation(CARMEN)
    other = conversation(CARMEN.upper())
    block(chat)

    unblocked = unblock(other)
    unblock(other)

    assert unblocked.blocked is False
    assert not BlockedEmail.objects.exists()
    assert run("chat.conversation.get", {"conversation_id": str(chat.id)}, team()).blocked is False
    assert recorded(events.CONVERSATION_UNBLOCKED) == [{"id": str(other.id)}]


def test_whoever_does_not_see_the_customers_contact_details_blocks_without_seeing_the_email():
    chat = conversation(CARMEN)
    blocked = block(chat, team(contact=False))
    assert (blocked.blocked, blocked.email) == (True, None)
    assert BlockedEmail.objects.get().email == CARMEN


def test_a_conversation_that_no_longer_exists_is_neither_blocked_nor_unblocked():
    gone = {"conversation_id": str(uuid.uuid7())}
    for name in ("chat.conversation.block", "chat.conversation.unblock"):
        with pytest.raises(NotFound):
            run(name, gone, team())
    assert not BlockedEmail.objects.exists()


def test_the_team_still_answers_a_blocked_conversation():
    chat = conversation(CARMEN)
    block(chat)
    payload = {"conversation_id": str(chat.id), "text": "Te escribimos por aquí", "client_key": str(uuid.uuid4())}

    run("chat.message.send", payload, team())

    assert Message.objects.get().text == "Te escribimos por aquí"


# The chat page's side


def test_the_page_of_a_blocked_conversation_says_it_can_no_longer_write_and_again_once_unblocked():
    browser = Browser()
    key, chat = started(browser)
    assert browser.call("chat.public.messages", {"key": key}).blocked is False

    block(chat)
    assert browser.call("chat.public.messages", {"key": key}).blocked is True

    unblock(chat)
    assert browser.call("chat.public.messages", {"key": key}).blocked is False


@pytest.mark.usefixtures("hub_files")
def test_a_blocked_conversation_takes_no_message_nor_file_and_says_so_in_the_visitor_s_language(monkeypatch):
    browser = Browser(language="es")
    key, chat = started(browser)
    block(chat)
    saved = []
    monkeypatch.setattr(storages["hub_files"], "save", lambda *args, **kwargs: saved.append(args))

    with pytest.raises(OperationError) as refused:
        browser.send("¿Seguís ahí?", key=key, attachments=[PHOTO])

    assert (refused.value.status, refused.value.code, refused.value.message) == (403, "chat.blocked", CANNOT_WRITE_ES)
    assert refused.value.fields is None
    assert (Message.objects.count(), Attachment.objects.count(), saved) == (1, 0, [])
    assert len(recorded(events.MESSAGE_RECEIVED)) == 1


def test_a_blocked_email_starts_no_conversation_and_is_told_so_under_the_email_whatever_its_capitals():
    _key, chat = started(Browser())
    block(chat)

    with pytest.raises(OperationError) as refused:
        Browser(language="es", address="198.51.100.9").send("Hola otra vez", email="CARMEN@correo.example")

    assert (refused.value.status, refused.value.code) == (403, "chat.blocked")
    assert refused.value.fields == {"email": CANNOT_WRITE_ES}
    assert (Conversation.objects.count(), Message.objects.count()) == (1, 1)
    assert len(recorded(events.CONVERSATION_STARTED)) == 1


def test_once_unblocked_the_conversation_and_the_email_write_again():
    browser = Browser()
    key, chat = started(browser)
    block(chat)
    unblock(chat)

    again = browser.send("Ya puedo escribir", key=key)
    other = Browser(address="198.51.100.9").send("Y empezar otra", email=CARMEN)

    assert again.key == key == key_for(chat.id)
    assert other.key != key
    assert Message.objects.count() == 3


def test_a_refused_message_does_not_count_towards_the_limits_of_the_device():
    browser = Browser()
    _key, chat = started(browser)
    block(chat)

    for _ in range(sending.VISITOR_CONVERSATIONS):
        with pytest.raises(OperationError) as refused:
            browser.send(email=CARMEN)
        assert refused.value.code == "chat.blocked"
    browser.send(email="luis@correo.example")

    assert Conversation.objects.count() == 2


def test_another_email_still_writes_while_one_is_blocked():
    _key, chat = started(Browser())
    block(chat)
    Browser(address="198.51.100.9").send(email="luis@correo.example")
    assert Conversation.objects.count() == 2
