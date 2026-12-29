"""What layer 1 of the assistant's QA does not say of the Chat: that a person's own words, none of them an ask nor a probe,
bring each of its tools among the first ten in Spanish and in English by its asks, and that «chat» alone, which people
also say of a WhatsApp, leaves both apps' tools in the turn.

Every ask of every tool of chat bringing its tool among the first ten, role by role, in both languages, is
``base/tests/test_assistant_asks.py``'s (chat is listed in ``LIVE_ASSISTANT_ASKS_REQUIRED``).
"""

import pytest

from apps.invoice.tests.conftest import catalog_of, in_hubs
from base.models import Membership
from base.tests.test_assistant_asks import (
    TOP,
    assert_offered_with_room,
    assert_own_words,
    english_coverage_test,
    english_words_test,
    offered_place,
    offered_to,
    own_words_test,
)

from .conftest import HUB_DB

__all__ = ["catalog_of"]

COUNT = "chat.conversation.count_unread"
OWN_WORDS = [
    ("chat.attachment.get", "bájame el presupuesto que adjuntó Carmen en el chat de la web"),
    ("chat.conversation.block", "no quiero que Carmen nos escriba más por el chat de la web, bloquéala"),
    ("chat.conversation.get", "¿le quedan respuestas a Carmen en el chat de la web?"),
    ("chat.conversation.list", "¿con cuánta gente hablamos en el chat de la web?"),
    ("chat.conversation.notices", "¿ha llegado algo nuevo al chat de la web esta tarde?"),
    ("chat.conversation.read", "lo de Carmen del chat de la web ya está leído"),
    ("chat.conversation.set_status", "reabre lo de Carmen del chat de la web"),
    ("chat.conversation.unblock", "que Carmen pueda volver a escribir en el chat de la web"),
    ("chat.message.list", "¿qué nos preguntaba Carmen por el chat de la web?"),
    ("chat.message.send", "dile a Carmen por el chat de la web que mañana cerramos"),
    ("chat.page.qr", "quiero la imagen del QR del chat de la web para el mostrador"),
    ("chat.settings.get", "¿está abierto ahora mismo el chat de la web para los clientes?"),
    ("chat.settings.update", "quita el botón del chat de la web"),
]
OWN_WORDS_EN = [
    ("chat.attachment.get", "get me the quote Carmen attached in the website chat"),
    ("chat.conversation.block", "don't let Carmen write in the website chat any more"),
    (COUNT, "any unread messages in the website chat?"),
    ("chat.conversation.get", "can I still answer Carmen in the website chat?"),
    ("chat.conversation.list", "who are we talking to in the website chat?"),
    ("chat.conversation.notices", "did anyone write in the website chat this morning?"),
    ("chat.conversation.read", "Carmen's website chat is already read"),
    ("chat.conversation.set_status", "reopen the one with Carmen in the website chat"),
    ("chat.conversation.unblock", "Carmen can write in the website chat once more, unblock her"),
    ("chat.message.list", "what was Carmen asking in the website chat?"),
    ("chat.message.send", "tell Carmen in the website chat we're closed tomorrow"),
    ("chat.page.qr", "where's the QR code people scan for the website chat?"),
    ("chat.settings.get", "can customers write to us in the website chat now?"),
    ("chat.settings.update", "customers shouldn't be able to use the website chat this week"),
]
#: «Chat» with no «web» beside it, as the team says it when the business has no WhatsApp.
JUST_CHAT = [
    (COUNT, "¿tengo mensajes en el chat?"),
    ("chat.message.send", "contéstale en el chat que abrimos a las nueve"),
    ("chat.message.send", "contesta a Raúl en el chat"),
]

test_the_owners_own_words_reach_each_tool_by_its_asks = in_hubs(own_words_test(OWN_WORDS, "es"))
test_a_request_in_english_is_lifted_by_its_english_asks = in_hubs(english_words_test(OWN_WORDS_EN))
test_each_tool_has_its_own_english_words = english_coverage_test("chat", OWN_WORDS_EN)
#: The count comes by its name, which the app's group of words gives «chat», also without its asks.
test_each_tool_has_its_own_spanish_words = english_coverage_test("chat", OWN_WORDS, also=[COUNT])


@HUB_DB
@pytest.mark.parametrize(("name", "phrase"), JUST_CHAT)
def test_the_chat_said_without_the_web_brings_its_tool(catalog_of, name, phrase):
    tools = catalog_of(Membership.Role.OWNER, "es")
    assert_own_words(tools, name, phrase, "es")
    assert_offered_with_room(tools, name, phrase, room=TOP)


@HUB_DB
@pytest.mark.parametrize(
    ("phrase", "name"),
    [
        ("contesta a Raúl en el chat", "chat.message.send"),
        ("¿qué ha escrito Raúl en el chat?", "chat.message.list"),
        ("léeme el chat de Raúl", "chat.message.list"),
    ],
)
def test_a_chat_that_may_be_of_whatsapp_leaves_the_conversations_of_both_in_the_turn(catalog_of, phrase, name):
    """With a Raúl in each, the model finds both and asks which one."""
    offered = offered_to(catalog_of(Membership.Role.OWNER, "es"), phrase)
    assert "whatsapp_inbox.conversation.list" in offered
    assert name in offered


@HUB_DB
def test_a_whatsapp_named_as_one_is_never_answered_in_the_chat(catalog_of):
    tools = catalog_of(Membership.Role.OWNER, "es")
    place = offered_place(tools, "whatsapp_inbox.message.send", "responde por WhatsApp a Raúl que abrimos a las nueve")
    assert place is not None
    assert place < (offered_place(tools, "chat.message.send", "responde por WhatsApp a Raúl que abrimos a las nueve") or 99)
