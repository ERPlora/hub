"""Two people of the team answering at the same instant (threads, real transactions): the second waits for the first
one's lock on the conversation, then counts what it left, so the team never sends more than 3 answers in a row.

Business A runs on a plan with room for both sessions (``plan_with_room``): on Free's, the second would wait for its
turn to open a transaction, never for the lock."""

import uuid

import pytest
from live.errors import Conflict

from apps.chat.models import Message
from base.tenancy.tests.concurrency import at_once, plan_with_room

from .conftest import HUB_DB_COMMITTED, conversation, run, team, written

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
