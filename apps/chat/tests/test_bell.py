"""How the team hears of the chat: the bell counts the conversations with something unread, and the installed app tells
the device of each new message of a customer, with who wrote and what (CHAT-F14)."""

import datetime as dt
import uuid

from django.apps import apps
from django.utils import timezone, translation
from live.meta import BellCounter, DeviceNotice
from live.operations import get

from apps.chat import events
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.schemas import NoIn
from apps.chat.schemas.conversations import NoticesIn, NoticesOut, UnreadCountOut
from apps.customer.models import Customer
from base.assistant.tools import is_tool

from .conftest import HUB_DB, Browser, conversation, run, team, written

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"


def ago(minutes: int) -> dt.datetime:
    return timezone.now() - dt.timedelta(minutes=minutes)


def chat():
    return apps.get_app_config("chat")


def at(message: Message, moment: dt.datetime) -> Message:
    Message.objects.filter(pk=message.pk).update(created_at=moment)
    message.refresh_from_db()
    return message


def test_declarations():
    for name, op_input, op_output in [
        ("chat.conversation.count_unread", NoIn, UnreadCountOut),
        ("chat.conversation.notices", NoticesIn, NoticesOut),
    ]:
        op = get(name)
        assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.reply", op_input, op_output)
        assert is_tool(op)


def test_the_bell_counts_the_conversations_with_something_unread():
    conversation(CARMEN, unread_since=ago(3))
    conversation("luis@correo.example", unread_since=ago(1), status="closed")
    conversation("ana@correo.example")

    assert run("chat.conversation.count_unread", {}, team()).count == 2


def test_the_count_goes_up_with_a_customer_s_message_and_down_once_somebody_of_the_team_opens_it():
    def counted() -> int:
        return run("chat.conversation.count_unread", {}, team()).count

    customer = Browser()
    first = customer.send("¿Tenéis hueco el sábado?", email=CARMEN)
    assert counted() == 1
    opened = {"conversation_id": str(Conversation.objects.get().id)}

    run("chat.conversation.read", opened, team())
    assert counted() == 0

    customer.send("¿Y el domingo?", key=first.key)
    assert counted() == 1
    run("chat.message.send", {**opened, "text": "Sí, a las 10", "client_key": str(uuid.uuid4())}, team())
    assert counted() == 1


def test_the_bell_opens_the_chat_window_over_the_screen_and_follows_what_changes_the_count():
    [counter] = chat().bell
    assert isinstance(counter, BellCounter)
    assert (counter.key, counter.operation, counter.route, counter.permission) == (
        "unread", "chat.conversation.count_unread", "/chat/window", "chat.reply",
    )  # fmt: skip
    assert list(counter.refresh_on) == [events.MESSAGE_RECEIVED, events.CONVERSATION_READ, events.CONVERSATION_ERASED]
    with translation.override("es"):
        assert str(counter.title % {"count": 2}) == "2 conversaciones del chat sin leer"
        assert str(counter.body) == "Si nadie lee un mensaje en 5 minutos, sale un correo a quienes contestan el chat."
        assert str(counter.action_label) == "Leer las conversaciones"


def test_the_device_is_told_of_each_unread_conversation_by_the_customer_s_last_message():
    ana = Customer.objects.create(name="Ana López", email="ana@correo.example")
    older = conversation(CARMEN, unread_since=ago(10))
    at(written(older, "¿Tenéis hueco el sábado?"), ago(10))
    newer = conversation("ana@correo.example", customer=ana, unread_since=ago(4))
    asked = at(written(newer, "¿Y el domingo?"), ago(4))
    at(written(newer, "Te miro", Message.Author.TEAM, "Marta"), ago(2))
    read = conversation("luis@correo.example")
    at(written(read, "Gracias"), ago(1))

    rows = run("chat.conversation.notices", {}, team()).rows

    assert [(row.id, row.display_name, row.last_message_preview) for row in rows] == [
        (newer.id, "Ana López", "¿Y el domingo?"),
        (older.id, CARMEN, "¿Tenéis hueco el sábado?"),
    ]
    assert rows[0].at == asked.created_at


def test_a_message_with_only_files_is_told_by_their_names():
    chat_row = conversation(CARMEN, unread_since=ago(1))
    photo = written(chat_row, "")
    Attachment.objects.create(message=photo, name="color.jpg", content_type="image/jpeg", size=3, file_key="chat/x")

    [row] = run("chat.conversation.notices", {}, team()).rows

    assert row.last_message_preview == "color.jpg"


def test_the_notices_since_an_instant_and_at_most_a_few():
    for minutes in (30, 20, 10):
        row = conversation(f"c{minutes}@correo.example", unread_since=ago(minutes))
        at(written(row, f"{minutes}"), ago(minutes))

    assert [row.last_message_preview for row in run("chat.conversation.notices", {"limit": 1}, team()).rows] == ["10"]
    since = {"since": ago(25).isoformat()}
    assert [row.last_message_preview for row in run("chat.conversation.notices", since, team()).rows] == ["10", "20"]
    old = conversation("old@correo.example", unread_since=ago(60 * 25))
    at(written(old, "ayer"), ago(60 * 25))
    assert "ayer" not in [row.last_message_preview for row in run("chat.conversation.notices", {}, team()).rows]


def test_the_notice_hides_the_customer_s_email_from_whoever_does_not_see_it():
    row = conversation(CARMEN, unread_since=ago(1))
    written(row, "Hola")

    [notice] = run("chat.conversation.notices", {}, team(contact=False)).rows

    assert notice.display_name == "c•••@correo.example"


def test_the_installed_app_tells_who_wrote_and_what_and_opens_that_conversation_in_the_chat_window():
    [notice] = chat().notices
    assert isinstance(notice, DeviceNotice)
    assert (notice.key, notice.operation, notice.route, notice.permission) == (
        "unread", "chat.conversation.notices", "/chat/window?conversation={id}", "chat.reply",
    )  # fmt: skip
    assert list(notice.body) == ["{last_message_preview}"]
    assert list(notice.refresh_on) == [events.MESSAGE_RECEIVED]
    with translation.override("es"):
        assert [str(title) for title in notice.title] == ["Chat · {display_name}", "Mensaje nuevo en el chat"]
