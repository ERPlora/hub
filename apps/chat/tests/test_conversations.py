"""The team's side of the chat's conversations: the list, the newest message first, searched by the customer's email or
their card's name and filtered by status and by unread, and one conversation (the customer's email only reaches whoever
sees the customers' contact details, BASE-F119); reading one, which reads it for the whole team, and closing or reopening
it (CHAT-F02, F03, F09)."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.operations import get

from apps.chat import events
from apps.chat.models import Conversation
from apps.chat.schemas import ConversationRefIn
from apps.chat.schemas.conversations import ConversationListIn, ConversationOut, ConversationPage, SetStatusIn
from apps.customer.models import Customer
from base.assistant.tools import is_tool

from .conftest import HUB_DB, A, conversation, run, team
from .conftest import events as recorded

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"
LUIS = "luis@correo.example"


def card(name: str, email: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)


def ago(minutes: int) -> dt.datetime:
    return timezone.now() - dt.timedelta(minutes=minutes)


def listed(payload: dict | None = None, ctx: OperationContext | None = None) -> list[str]:
    return [row.display_name for row in run("chat.conversation.list", payload, ctx or team()).rows]


def test_declarations():
    for name, op_input, op_output in [
        ("chat.conversation.list", ConversationListIn, ConversationPage),
        ("chat.conversation.get", ConversationRefIn, ConversationOut),
    ]:
        op = get(name)
        assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.reply", op_input, op_output)
        assert is_tool(op)


def test_the_newest_message_first_named_by_the_card_or_by_the_email():
    ana = card("Ana López", "ana@correo.example")
    conversation(CARMEN, last_message_at=ago(30), last_message_preview="¿Tenéis hueco?")
    linked = conversation("ana@correo.example", customer=ana, last_message_at=ago(5), unread_since=ago(5))
    conversation(LUIS, last_message_at=ago(60), status="closed")

    page = run("chat.conversation.list", {}, team())

    assert (page.total, page.limit, page.offset) == (3, 50, 0)
    assert [row.display_name for row in page.rows] == ["Ana López", CARMEN, LUIS]
    first, second, third = page.rows
    assert (first.id, first.email, first.customer_id, first.customer_name) == (linked.id, "ana@correo.example", ana.id, "Ana López")
    assert (first.status, first.unread, second.unread) == ("open", True, False)
    assert (second.customer_id, second.customer_name, second.last_message_preview) == (None, "", "¿Tenéis hueco?")
    assert third.status == "closed"


def test_a_deleted_card_names_the_conversation_no_more():
    ana = card("Ana López", "ana@correo.example")
    conversation("ana@correo.example", customer=ana)
    Customer.objects.filter(pk=ana.pk).update(deleted_at=timezone.now())

    [row] = run("chat.conversation.list", {}, team()).rows

    assert (row.display_name, row.customer_id, row.customer_name) == ("ana@correo.example", None, "")


def test_the_list_comes_by_pages():
    for minutes in range(5):
        conversation(f"c{minutes}@correo.example", last_message_at=ago(minutes))

    page = run("chat.conversation.list", {"limit": 2, "offset": 2}, team())

    assert ([row.display_name for row in page.rows], page.total) == (["c2@correo.example", "c3@correo.example"], 5)


def test_searched_by_the_customer_s_email_or_their_card_s_name():
    ana = card("Ana López", "ana.lopez@correo.example")
    conversation("ana.lopez@correo.example", customer=ana)
    conversation(CARMEN)

    assert listed({"search": "carmen@"}) == [CARMEN]
    assert listed({"search": "lopez"}) == ["Ana López"]
    assert listed({"search": "nadie"}) == []


def test_without_the_customers_contact_details_the_email_is_hidden_and_not_searched():
    ana = card("Ana López", "ana@correo.example")
    conversation("ana@correo.example", customer=ana, last_message_at=ago(1))
    conversation(CARMEN, last_message_at=ago(2))
    blind = team(contact=False)

    rows = run("chat.conversation.list", {}, blind).rows

    assert [(row.display_name, row.email) for row in rows] == [("Ana López", None), ("c•••@correo.example", None)]
    assert listed({"search": "carmen"}, blind) == []
    assert listed({"search": "ana@"}, blind) == []
    assert listed({"search": "López"}, blind) == ["Ana López"]


def test_filtered_by_status_and_by_unread():
    conversation(CARMEN, unread_since=ago(1), last_message_at=ago(1))
    conversation(LUIS, status="closed", last_message_at=ago(2))
    conversation("ana@correo.example", last_message_at=ago(3))

    assert listed({"status": "closed"}) == [LUIS]
    assert listed({"status": "open"}) == [CARMEN, "ana@correo.example"]
    assert listed({"unread": True}) == [CARMEN]
    assert listed({"unread": False}) == [LUIS, "ana@correo.example"]


def test_one_conversation():
    ana = card("Ana López", "ana@correo.example")
    chat = conversation("ana@correo.example", customer=ana, unread_since=ago(1))

    found = run("chat.conversation.get", {"conversation_id": str(chat.id)}, team())

    assert (found.id, found.display_name, found.email, found.customer_id, found.unread) == (
        chat.id, "Ana López", "ana@correo.example", ana.id, True,
    )  # fmt: skip


def test_a_conversation_that_no_longer_exists_says_so():
    with pytest.raises(NotFound) as refused:
        run("chat.conversation.get", {"conversation_id": str(uuid.uuid7())}, team())
    assert refused.value.code == "chat.conversation_not_found"
    assert str(refused.value) == "This conversation no longer exists."


def test_whoever_does_not_answer_the_chat_reads_none_of_it():
    conversation(CARMEN)
    nobody = OperationContext(scope=A, actor="tester", permissions=frozenset({"chat.manage"}), language="en")
    with pytest.raises(PermissionDenied):
        run("chat.conversation.list", {}, nobody)


# Reading and the status


def test_the_writes_of_the_team():
    for name, op_input in [("chat.conversation.read", ConversationRefIn), ("chat.conversation.set_status", SetStatusIn)]:
        op = get(name)
        assert (op.kind, op.permission, op.input, op.output, op.repeatable) == (
            "command", "chat.reply", op_input, ConversationOut, True,
        )  # fmt: skip
        assert is_tool(op)
    # Closing or reopening a conversation is a person's, never an automation's alone.
    assert get("chat.conversation.set_status").confirmation.risk == "high"


def test_reading_a_conversation_reads_it_for_the_whole_team_and_calls_off_the_team_s_email():
    chat = conversation(CARMEN, unread_since=ago(3), team_alerted_at=ago(1))

    read = run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())

    chat.refresh_from_db()
    assert (read.unread, chat.unread_since, chat.team_alerted_at) == (False, None, None)
    assert recorded(events.CONVERSATION_READ) == [{"id": str(chat.id)}]


def test_reading_it_again_tells_nobody():
    chat = conversation(CARMEN, unread_since=ago(3))
    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())
    run("chat.conversation.read", {"conversation_id": str(chat.id)}, team())
    assert len(recorded(events.CONVERSATION_READ)) == 1


def test_a_conversation_is_closed_and_reopened():
    chat = conversation(CARMEN)

    closed = run("chat.conversation.set_status", {"conversation_id": str(chat.id), "status": "closed"}, team())
    run("chat.conversation.set_status", {"conversation_id": str(chat.id), "status": "closed"}, team())
    reopened = run("chat.conversation.set_status", {"conversation_id": str(chat.id), "status": "open"}, team())

    assert (closed.status, reopened.status) == ("closed", "open")
    assert Conversation.objects.get().status == "open"
    assert recorded(events.STATUS_CHANGED) == [
        {"id": str(chat.id), "status": "closed"},
        {"id": str(chat.id), "status": "open"},
    ]


def test_a_conversation_that_no_longer_exists_is_neither_read_nor_closed():
    gone = {"conversation_id": str(uuid.uuid7())}
    with pytest.raises(NotFound):
        run("chat.conversation.read", gone, team())
    with pytest.raises(NotFound):
        run("chat.conversation.set_status", {**gone, "status": "closed"}, team())
