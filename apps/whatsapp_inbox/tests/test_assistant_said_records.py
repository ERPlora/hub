"""A write of the WhatsApp inbox that takes a conversation, the person it goes to or the customer card it is joined to
by the words a person said shows on its card the one it found, never only those words: «close 600 111 222» says
«Conversation: Ana López». The card reads each of them as the write will find it, and the write checks them with that
same read before any card: words several fit, or none, draw no card and the model asks which one; and the yes holds
only for what the card showed (hub#3364, BASE-F97, WHATSAPP_INBOX-F05, F07, F10, F20, F32, F35, F36, F37)."""

import dataclasses

import pytest
from live.operations import get

from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import card, connect, ctx_for, key, receive, run
from base import cards
from base.tenancy.tests.business import HUB_DB

pytestmark = HUB_DB

#: Each write on a conversation with what else it takes; the conversation is said by its number.
ON_A_CONVERSATION = [
    ("whatsapp_inbox.conversation.mark_read", {}),
    ("whatsapp_inbox.conversation.flag", {}),
    ("whatsapp_inbox.conversation.set_status", {"status": "closed"}),
    ("whatsapp_inbox.conversation.erase", {}),
    ("whatsapp_inbox.conversation.assign", {"unassign": True}),
    ("whatsapp_inbox.conversation.link_customer", {"unlink": True}),
    ("whatsapp_inbox.note.add", {"text": "Call her back"}),
    ("whatsapp_inbox.message.send", {"text": "See you tomorrow", "client_message_id": key()}),
]
WRITES = [write for write, _ in ON_A_CONVERSATION]
LINK = "whatsapp_inbox.conversation.link_customer"
EVERY_INBOX_PERMISSION = {
    "whatsapp_inbox.view",
    "whatsapp_inbox.reply",
    "whatsapp_inbox.assign",
    "whatsapp_inbox.configure",
    "whatsapp_inbox.erase",
}


@pytest.fixture
def inbox(make_user):
    """Ana's conversation (+34 600 111 222), joined to her card «Ana López»; Jorge's; two people of the team («Marta
    Ruiz», «Marta Gil») and «Luis Gómez»; two more cards, «Elena Martín» and «Elena Sanz»."""
    connect()
    ana = Conversation.objects.get(pk=receive("wamid.1", "34600111222", contact_name="Ana").conversation_id)
    receive("wamid.2", "34600333444", contact_name="Jorge")
    lopez = card("Ana López", "600999888")
    run("whatsapp_inbox.conversation.link_customer", {"id": str(ana.id), "customer_id": str(lopez.id)})
    make_user("marta", first_name="Marta", last_name="Ruiz")
    make_user("marta.gil", first_name="Marta", last_name="Gil")
    make_user("luis", first_name="Luis", last_name="Gómez")
    card("Elena Martín", "600555444")
    card("Elena Sanz", "600444333")
    return ana


def card_of(write: str, arguments: dict, language: str, ctx=None) -> dict:
    drawn = cards.card(get(write), arguments, language, ctx or ctx_for(language=language))
    return {field["name"]: field["value"] for field in drawn["fields"]}


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_conversation_said_by_its_number_is_shown_as_the_inbox_calls_it(inbox, write, extra, language):
    """«600 111 222» is «Ana López», the card the conversation is joined to: never the words said."""
    said = card_of(write, {"conversation": "600 111 222", **extra}, language)
    assert said["conversation"] == "Ana López"


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_person_and_the_card_said_by_words_are_shown_as_found(inbox, language):
    """«luis» is «Luis Gómez», and «martín» the card «Elena Martín»."""
    assigned = card_of("whatsapp_inbox.conversation.assign", {"conversation": "Jorge", "assignee": "luis"}, language)
    assert (assigned["conversation"], assigned["assignee"]) == ("Jorge", "Luis Gómez")
    joined = card_of(
        "whatsapp_inbox.conversation.link_customer", {"conversation": "Jorge", "customer": "martín"}, language
    )
    assert (joined["conversation"], joined["customer"]) == ("Jorge", "Elena Martín")


def test_with_nobody_at_hand_the_card_says_the_words_as_said(inbox):
    """An automation's card has no person to read as: it says what was said rather than leaving it out."""
    drawn = cards.card(
        get("whatsapp_inbox.conversation.assign"), {"conversation": "Jorge", "assignee": "luis"}, "en"
    )
    assert {field["name"]: field["value"] for field in drawn["fields"]} == {"conversation": "Jorge", "assignee": "luis"}


def only(*permissions: str):
    """A person with only ``permissions`` (and the Hub's home), in Spanish: a role the business makes itself."""
    return dataclasses.replace(ctx_for(language="es"), permissions=frozenset({"base.view_home", *permissions}))


