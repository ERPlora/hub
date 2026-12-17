"""Two people of the team answering at the same instant (threads, real transactions): the second waits for the first
one's lock on the conversation, then counts what it left, so the team never sends more than 3 answers in a row. Two runs
of the yearly erasure at once erase each conversation once. Two first messages of one email at once start one
conversation, which takes both.

Business A runs on a plan with room for both sessions (``plan_with_room``): on Free's, the second would wait for its
turn to open a transaction, never for the lock."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict

from apps.chat import events as names
from apps.chat.models import Conversation, Message
from base.tenancy.tests.concurrency import at_once, meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, A, conversation, events, run, team, visitor, written

#: The fixture that gives business A a plan with room for both sessions.
__all__ = ["plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]


def answer(chat, actor: str):
    payload = {"conversation_id": str(chat.id), "text": f"Soy {actor}", "client_key": str(uuid.uuid4())}
    return lambda: run("chat.message.send", payload, team(actor=actor))


def test_two_answers_at_once_on_the_third_leave_three_in_a_row():
    chat = conversation()
    written(chat, "¿Tenéis hueco el sábado?")
    answer(chat, "laura")()
    answer(chat, "laura")()

    results = at_once(answer(chat, "laura"), answer(chat, "pablo"))

    refused = [result for result in results if isinstance(result, Conflict)]
    assert [error.code for error in refused] == ["chat.reply_limit"]
    assert Message.objects.filter(author=Message.Author.TEAM).count() == 3


def locks_conversations(sql: str) -> bool:
    return 'FROM "chat_conversation"' in sql and "FOR UPDATE" in sql


def expire():
    return run("chat.conversation.expire", {}, system_context(A))


def test_two_runs_of_the_yearly_erasure_at_once_erase_each_conversation_once():
    old = timezone.now() - dt.timedelta(days=400)
    gone = {str(conversation(f"cliente{n}@correo.example", last_message_at=old).id) for n in range(3)}

    with meanwhile(locks_conversations, expire) as outcomes:
        first = expire()

    [second] = outcomes
    assert not isinstance(second, Exception), second
    assert (first.count, second.count) == (3, 0)
    assert sorted(event["id"] for event in events(names.CONVERSATION_ERASED)) == sorted(gone)
    assert not Conversation.objects.exists()


def first_message(text: str):
    payload = {"text": text, "email": "carmen@correo.example", "client_key": str(uuid.uuid4())}
    return lambda: run("chat.public.send", payload, visitor())


def starts_a_conversation(sql: str) -> bool:
    return sql.startswith('INSERT INTO "chat_conversation"')


def test_two_first_messages_of_one_email_at_once_start_one_conversation_that_takes_both():
    with meanwhile(starts_a_conversation, first_message("Dos")) as outcomes:
        first = first_message("Uno")()

    [second] = outcomes
    assert not isinstance(second, Exception), second
    assert first.key != ""
    assert (second.key, second.message) == ("", None)
    chat = Conversation.objects.get()
    assert sorted(chat.messages.values_list("text", flat=True)) == ["Dos", "Uno"]
