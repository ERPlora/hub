"""The chat page opened with an email's link confirms that email (``chat.public.confirm``): the provisional key of the
browser that started its conversation opens it no more. Opening the page's HTML confirms nothing."""

import uuid

import pytest
from live.errors import NotFound
from live.operations import INTERNAL, get

from apps.chat.keys import key_for
from apps.chat.models import Conversation
from apps.chat.schemas.public import PublicConfirmIn, PublicConfirmOut

from .conftest import HUB_DB, Browser, key_of

pytestmark = HUB_DB

CARMEN = "carmen@correo.example"


def test_declaration():
    op = get("chat.public.confirm")
    assert (op.kind, op.permission, op.input, op.output) == ("command", "chat.public", PublicConfirmIn, PublicConfirmOut)
    assert op.ai_spec() == INTERNAL


def test_the_email_s_link_empties_the_provisional_key_and_once_is_enough():
    Browser().send("Hola", email=CARMEN)
    chat = Conversation.objects.get()

    for _ in range(2):
        Browser().call("chat.public.confirm", {"key": key_of(chat)})

    chat.refresh_from_db()
    assert chat.provisional_hash == ""


def test_a_key_that_opens_nothing_confirms_nothing_and_says_so_in_the_visitor_s_language():
    Browser().send("Hola", email=CARMEN)

    with pytest.raises(NotFound) as refused:
        Browser(language="es").call("chat.public.confirm", {"key": key_for(uuid.uuid7(), CARMEN)})

    assert refused.value.code == "chat.conversation_not_found"
    assert refused.value.message == "Este enlace ya no abre ninguna conversación. Puedes empezar otra."
    assert Conversation.objects.get().provisional_hash != ""
