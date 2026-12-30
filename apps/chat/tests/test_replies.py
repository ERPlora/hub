"""An answer of the team from the Hub (CHAT-F08): kept once by its key, signed with the name of whoever writes it, with
its files in the business's file store within the plan's space. Answering neither reopens nor closes the conversation."""

import base64
import dataclasses
import datetime as dt
import uuid

import pytest
from django.contrib.auth import get_user_model
from django.core.files.storage import storages
from django.utils import timezone, translation
from live.assistant import risk
from live.errors import Conflict, NotFound, OperationError
from live.operations import get
from pydantic import ValidationError

from apps.chat import events
from apps.chat.keys import hash_key, provisional_key
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.schemas.conversations import SendIn
from apps.chat.schemas.messages import MessageOut
from apps.chat.queries.reply_limit import REPLY_LIMIT
from base.assistant.tools import is_tool
from base.operations import hub_id
from base.storage import hub_prefix
from base.tests.staff_named import named_only_in_staff

from .conftest import HUB_DB, A, conversation, key_of, run, team, visitor, written
from .conftest import events as recorded

pytestmark = HUB_DB

JPEG = b"\xff\xd8JPG"
PHOTO = {"name": "hueco.jpg", "content_type": "image/jpeg", "data": base64.b64encode(JPEG).decode()}


def answer(chat: Conversation, text: str = "Sí, a las 10", ctx=None, **fields):
    payload = {"conversation_id": str(chat.id), "text": text, "client_key": str(uuid.uuid4()), **fields}
    return run("chat.message.send", payload, ctx or team())


def test_declaration():
    op = get("chat.message.send")
    assert (op.kind, op.permission, op.input, op.output) == ("command", "chat.reply", SendIn, MessageOut)
    # The assistant asks to type a word before it, and no automation answers a customer alone.
    assert (is_tool(op), risk(op)) == (True, "high")


def test_the_answer_is_signed_with_the_name_of_whoever_writes_it():
    laura = get_user_model().objects.create_user(username="laura", first_name="Laura", last_name="Gómez")
    chat = conversation()

    sent = answer(chat, ctx=team(actor=laura))

    message = Message.objects.get()
    assert (message.author, message.author_name, message.text) == ("team", "Laura Gómez", "Sí, a las 10")
    assert (sent.id, sent.author, sent.author_name, sent.attachments) == (message.id, "agent", "Laura Gómez", [])


def test_the_answer_goes_to_the_top_of_the_list_without_reopening_closing_or_reading_it():
    since = timezone.now() - dt.timedelta(minutes=5)
    closed = conversation(status="closed", unread_since=since, last_message_preview="¿Hay hueco?")

    sent = answer(closed, "Mañana a las 10")

    closed.refresh_from_db()
    assert (closed.status, closed.unread_since) == ("closed", since)
    assert (closed.last_message_at, closed.last_message_preview) == (sent.created_at, "Mañana a las 10")
    opened = conversation("luis@correo.example")
    answer(opened)
    assert Conversation.objects.get(pk=opened.pk).status == "open"


def test_the_event_carries_ids_and_nothing_of_the_answer():
    chat = conversation()
    sent = answer(chat)
    assert recorded(events.MESSAGE_SENT) == [{"id": str(sent.id), "conversation_id": str(chat.id)}]


def test_a_retry_keeps_the_answer_once_and_tells_nobody_again():
    chat = conversation()
    payload = {"conversation_id": str(chat.id), "text": "Sí", "client_key": str(uuid.uuid4())}
    first = run("chat.message.send", payload, team())
    again = run("chat.message.send", payload, team())
    assert first.id == again.id
    assert Message.objects.count() == 1
    assert len(recorded(events.MESSAGE_SENT)) == 1


def test_an_answer_says_something():
    with pytest.raises(ValidationError):
        answer(conversation(), "   ")


def test_a_conversation_that_no_longer_exists_takes_no_answer():
    gone = conversation()
    gone_id = gone.id
    gone.delete()
    with pytest.raises(NotFound) as refused:
        run("chat.message.send", {"conversation_id": str(gone_id), "text": "Hola", "client_key": str(uuid.uuid4())}, team())
    assert refused.value.code == "chat.conversation_not_found"
    assert not Message.objects.exists()


@pytest.mark.usefixtures("hub_files")
def test_the_files_of_an_answer_are_kept_in_the_business_s_file_store():
    chat = conversation()
    written(chat, "¿Qué color?")

    sent = answer(chat, "", attachments=[PHOTO])

    file = Attachment.objects.get()
    assert (file.message_id, file.name, file.size, file.file_key) == (sent.id, "hueco.jpg", 5, f"chat/{file.id}")
    with storages["hub_files"].open(f"{hub_prefix(hub_id(A))}/chat/{file.id}") as kept:
        assert kept.read() == JPEG
    assert Conversation.objects.get().last_message_preview == "hueco.jpg"


@pytest.mark.usefixtures("hub_files")
def test_files_past_the_plans_space_are_refused_with_the_plan_s_words(monkeypatch):
    from base.queries import files

    monkeypatch.setattr(files, "space_limit", lambda ctx: 1)
    with pytest.raises(Conflict) as refused:
        answer(conversation(), attachments=[PHOTO])
    assert refused.value.code == "base.file_no_space"
    assert not Message.objects.exists()


@pytest.mark.usefixtures("store_refuses")
def test_a_file_store_that_fails_keeps_nothing():
    with pytest.raises(OperationError) as refused:
        answer(conversation(), attachments=[PHOTO])
    assert (refused.value.status, refused.value.code) == (503, "chat.file_not_kept")
    assert not Message.objects.exists()


# ── At most 3 answers in a row (CHAT-F19) ──────────────────────────────────────────────────────────────────────────


def left(chat: Conversation) -> int:
    return run("chat.conversation.get", {"conversation_id": str(chat.id)}, team()).replies_left


def test_the_team_may_send_3_answers_in_a_row_and_the_conversation_says_how_many_are_left():
    chat = conversation()
    written(chat, "¿Tenéis hueco?")
    assert left(chat) == 3
    for remaining in (2, 1, 0):
        answer(chat)
        assert left(chat) == remaining


@pytest.mark.usefixtures("hub_files")
def test_the_fourth_in_a_row_is_refused_and_keeps_nothing(monkeypatch):
    chat = conversation()
    written(chat, "¿Tenéis hueco?")
    for _ in range(3):
        answer(chat)
    kept_files = []
    monkeypatch.setattr(storages["hub_files"], "save", lambda *args, **kwargs: kept_files.append(args))

    with pytest.raises(Conflict) as refused:
        answer(chat, "¿Sigues ahí?", attachments=[PHOTO])

    assert (refused.value.status, refused.value.code) == (409, "chat.reply_limit")
    assert str(refused.value) == "The team has sent 3 messages in a row. You can write again when the customer answers."
    assert (Message.objects.filter(author="team").count(), Attachment.objects.count(), kept_files) == (3, 0, [])
    assert len(recorded(events.MESSAGE_SENT)) == 3


def test_the_refusal_is_in_the_language_of_whoever_answers():
    chat = conversation()
    for _ in range(3):
        answer(chat)
    with pytest.raises(Conflict) as refused:
        answer(chat, ctx=dataclasses.replace(team(), language="es"))
    assert str(refused.value) == (
        "El equipo ha mandado 3 mensajes seguidos. Podrás escribir de nuevo cuando el cliente conteste."
    )


def test_the_refusal_says_one_message_in_the_singular():
    with translation.override("es"):
        said = REPLY_LIMIT % {"count": 1}
    assert said == "El equipo ha mandado 1 mensaje seguido. Podrás escribir de nuevo cuando el cliente conteste."


def test_a_message_of_the_customer_starts_the_count_again():
    chat = conversation()
    for _ in range(3):
        answer(chat)
    browser_key = key_of(chat)

    run("chat.public.send", {"key": browser_key, "text": "Vale, ¿y a las 11?", "client_key": str(uuid.uuid4())}, visitor())

    assert left(chat) == 3
    answer(chat, "A las 11 también")
    assert left(chat) == 2


def test_a_retry_of_the_third_is_given_again_and_not_refused():
    chat = conversation()
    answer(chat)
    answer(chat)
    payload = {"conversation_id": str(chat.id), "text": "Te esperamos", "client_key": str(uuid.uuid4())}
    third = run("chat.message.send", payload, team())

    assert run("chat.message.send", payload, team()).id == third.id
    assert left(chat) == 0


def test_the_count_is_kept_under_the_conversation_s_lock(monkeypatch):
    from apps.chat.services import replies

    locked = []
    find = replies.find_conversation
    monkeypatch.setattr(replies, "find_conversation", lambda *args, **kwargs: locked.append(kwargs) or find(*args, **kwargs))
    answer(conversation())
    assert locked == [{"lock": True}]


def test_a_conversation_the_code_of_before_signed_takes_its_email_s_key_with_an_answer_and_its_browser_keeps_its_own():
    chat = conversation()
    before = provisional_key(chat.id)
    Conversation.objects.filter(pk=chat.pk).update(token_hash=hash_key(before))

    answer(chat)

    chat.refresh_from_db()
    assert (chat.token_hash, chat.provisional_hash) == (hash_key(key_of(chat)), hash_key(before))


def test_the_answer_of_someone_named_only_in_staff_is_signed_with_that_name():
    irene = named_only_in_staff(get_user_model().objects.create_user(username="saas:7"))

    sent = answer(conversation(), ctx=team(actor=irene))

    assert (sent.author_name, Message.objects.get().author_name) == ("Irene Propietaria", "Irene Propietaria")
