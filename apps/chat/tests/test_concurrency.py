"""Two people of the team answering at the same instant (threads, real transactions): the second waits for the first
one's lock on the conversation, then counts what it left, so the team never sends more than 3 answers in a row. Two
people blocking the same email from two of its conversations keep it once, and two erasures that take the last two
conversations of a blocked email leave no block behind.

Business A runs on a plan with room for both sessions (``plan_with_room``): on Free's, the second would wait for its
turn to open a transaction, never for the lock."""

import threading
import uuid

import pytest
from live.context import system_context
from live.errors import Conflict

from apps.chat import events as names
from apps.chat.models import BlockedEmail, Conversation, Message
from apps.chat.services import customer_reactions
from apps.customer.models import Customer
from base.tenancy.tests.concurrency import WAIT_LIMIT, at_once, plan_with_room

from .conftest import HUB_DB_COMMITTED, A, blocked, conversation, events, run, team, written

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


def block(chat, actor: str):
    return lambda: run("chat.conversation.block", {"conversation_id": str(chat.id)}, team(actor=actor))


def test_two_blocks_of_one_email_at_once_keep_it_once_and_say_so_once():
    first = conversation("ana@cliente.example")
    second = conversation("ANA@cliente.example")

    results = at_once(block(first, "laura"), block(second, "pablo"))

    assert [getattr(result, "blocked", result) for result in results] == [True, True]
    assert BlockedEmail.objects.count() == 1
    assert len(events(names.CONVERSATION_BLOCKED)) == 1


def card(name: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": "ana@cliente.example"}).id)


def erase_for(customer: Customer):
    return lambda: run("chat.conversation.erase_for_customer", {"id": str(customer.id)}, system_context(A))


def test_two_erasures_at_once_of_the_last_conversations_of_a_blocked_email_leave_no_block(monkeypatch):
    lopez, perez = card("Ana López"), card("Ana Pérez")
    blocked(conversation("ana@cliente.example", customer=lopez))
    conversation("Ana@Cliente.example", customer=perez)
    # Both have erased their conversation when they look for what is left of the email.
    together = threading.Barrier(2, timeout=WAIT_LIMIT)
    unblock_gone = customer_reactions._unblock_gone

    def after_both_erased(emails):
        together.wait()
        return unblock_gone(emails)

    monkeypatch.setattr(customer_reactions, "_unblock_gone", after_both_erased)

    results = at_once(erase_for(lopez), erase_for(perez))

    assert [getattr(result, "count", result) for result in results] == [1, 1]
    assert not Conversation.objects.exists()
    assert not BlockedEmail.objects.exists()
