"""Two people of the team answering at the same instant (threads, real transactions): the second waits for the first
one's lock on the conversation, then counts what it left, so the team never sends more than 3 answers in a row. Two runs
of the yearly erasure at once erase each conversation once, and one held by another session waits for the next run. Two
first messages of one email at once start one conversation, which takes both. Two people blocking a conversation at
once keep its email once, and a customer's erasure that waits for the yearly one finds the conversation and its block
gone.

Business A runs on a plan with room for both sessions (``plan_with_room``): on Free's, the second would wait for its
turn to open a transaction, never for the lock."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict
from live.operations import atomic

from apps.chat import events as names
from apps.chat.models import BlockedEmail, Conversation, Message
from apps.customer.models import Customer
from base.tenancy.tests.concurrency import at_once, meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, A, blocked, conversation, events, run, team, visitor, written

#: The fixture that gives business A a plan with room for both sessions.
__all__ = ["plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room")]

ANA = "ana@cliente.example"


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


def test_a_conversation_another_session_holds_stays_for_the_next_run_of_the_yearly_erasure():
    old = timezone.now() - dt.timedelta(days=400)
    held = conversation(ANA, last_message_at=old)
    conversation("luis@correo.example", last_message_at=old)

    with atomic():
        list(Conversation.objects.select_for_update().filter(pk=held.pk))
        [first] = at_once(expire)

    assert getattr(first, "count", first) == 1
    assert list(Conversation.objects.values_list("id", flat=True)) == [held.id]
    assert expire().count == 1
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


def block(chat, actor: str):
    return lambda: run("chat.conversation.block", {"conversation_id": str(chat.id)}, team(actor=actor))


def test_two_people_blocking_a_conversation_at_once_keep_its_email_once_and_say_so_once():
    chat = conversation(ANA)

    results = at_once(block(chat, "laura"), block(chat, "pablo"))

    assert [getattr(result, "blocked", result) for result in results] == [True, True]
    assert BlockedEmail.objects.count() == 1
    assert len(events(names.CONVERSATION_BLOCKED)) == 1


def test_a_customers_erasure_that_waits_for_the_yearly_one_finds_the_conversation_and_its_block_gone():
    ana = Customer.objects.get(pk=run("customer.customer.create", {"name": "Ana López", "email": ANA}).id)
    blocked(conversation(ANA, customer=ana, last_message_at=timezone.now() - dt.timedelta(days=400)))
    erase = {"id": str(ana.id)}

    def erase_for_ana():
        return run("chat.conversation.erase_for_customer", erase, system_context(A))

    with meanwhile(locks_conversations, erase_for_ana) as outcomes:
        first = expire()

    [second] = outcomes
    assert (first.count, getattr(second, "count", second)) == (1, 0)
    assert len(events(names.CONVERSATION_ERASED)) == 1
    assert not Conversation.objects.exists()
    assert not BlockedEmail.objects.exists()
