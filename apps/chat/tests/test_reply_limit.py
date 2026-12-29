"""The check of an answer before the assistant's card (CHAT-F19): it finds the conversation, refuses the fourth answer in
a row in the person's language, and never one already kept."""

import uuid

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get

from apps.chat.models import Message
from apps.chat.schemas.conversations import ConversationOut, ReplyCheckIn

from .conftest import HUB_DB, conversation, ctx_for, run, team, visitor

pytestmark = HUB_DB

CHECK = "chat.message.check"


def test_declaration():
    op = get(CHECK)
    assert (op.kind, op.permission, op.input, op.output) == ("query", "chat.reply", ReplyCheckIn, ConversationOut)
    assert (op.ai_spec(), op.expose_api) == (INTERNAL, False)


@pytest.mark.parametrize("sent", [0, 2])
def test_an_answer_within_the_limit_finds_its_conversation(sent):
    chat = conversation(replies_in_a_row=sent)
    assert run(CHECK, {"conversation": "carmen"}, team()).id == chat.id


def test_the_fourth_in_a_row_is_refused_in_the_persons_language():
    conversation(replies_in_a_row=3)
    with pytest.raises(Conflict) as refused:
        run(CHECK, {"conversation": "carmen"}, ctx_for("hub_owner", language="es"))
    assert refused.value.code == "chat.reply_limit"
    assert "cuando el cliente conteste" in str(refused.value.message)


def test_an_answer_already_kept_is_not_refused():
    chat = conversation(replies_in_a_row=3)
    kept = Message.objects.create(conversation=chat, author="team", text="Sí", client_key=uuid.uuid4())
    assert run(CHECK, {"conversation": "carmen", "client_key": str(kept.client_key)}, team()).id == chat.id
    with pytest.raises(Conflict):
        run(CHECK, {"conversation": "carmen", "client_key": str(uuid.uuid4())}, team())


def test_a_conversation_that_is_not_there_or_not_theirs_to_answer_is_refused():
    with pytest.raises(NotFound):
        run(CHECK, {"conversation": "carmen"}, team())
    with pytest.raises(PermissionDenied):
        run(CHECK, {"conversation": "carmen"}, visitor())
