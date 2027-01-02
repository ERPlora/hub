"""A write of the email inbox that takes a conversation, the person it goes to or the customer card it is joined to by
the words a person said shows on its card the one it found, never only those words: «close the kitchen quote email»
says «Conversation: Ana López». The card reads each of them as the write will find it, and the write checks them with
that same read before any card: words several fit, or none, draw no card and the model asks which one; and the yes
holds only for what the card showed (hub#3364, BASE-F97, EMAIL_INBOX-F07, F09, F15, F16, F17, F18, F19)."""

import dataclasses

import pytest
from live.operations import get

from apps.customer.models import Customer
from apps.email_inbox.tests.conftest import HUB_DB, as_person, make_account, make_conversation, run
from base import cards

pytestmark = HUB_DB

#: Each write on a conversation with what else it takes; the conversation is said by words.
ON_A_CONVERSATION = [
    ("email_inbox.conversation.mark_read", {}),
    ("email_inbox.conversation.set_status", {"status": "closed"}),
    ("email_inbox.conversation.move", {"view": "other"}),
    ("email_inbox.conversation.assign", {"unassign": True}),
    ("email_inbox.conversation.link_customer", {"unlink": True}),
    ("email_inbox.note.add", {"text": "Call her back"}),
]
WRITES = [write for write, _ in ON_A_CONVERSATION]
LINK = "email_inbox.conversation.link_customer"
ASSIGN = "email_inbox.conversation.assign"
EVERY_INBOX_PERMISSION = {"email_inbox.view", "email_inbox.reply", "email_inbox.assign", "email_inbox.configure"}


def card(name: str, email: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)


@pytest.fixture
def inbox(make_user):
    """citas@, seen by Bea (the owner), «Luis Gil», «Marta Ruiz» and «Marta Gil»: Ana's conversation about the kitchen
    quote, joined to her card «Ana López», and Jorge's; two more cards, «Elena Martín» and «Elena Sanz»."""
    team = {
        "bea": make_user("bea", first_name="Bea", last_name="Soler", role="hub_owner"),
        "luis": make_user("luis", first_name="Luis", last_name="Gil"),
        "marta": make_user("marta", first_name="Marta", last_name="Ruiz"),
        "marta.gil": make_user("marta.gil", first_name="Marta", last_name="Gil"),
    }
    citas = make_account("citas@salon.example", people=tuple(user.person for user in team.values()))
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana", subject="Presupuesto de la cocina")
    lopez = card("Ana López", "ana.lopez@cliente.example")
    run(LINK, {"id": str(ana.id), "customer_id": str(lopez.id)})
    make_conversation(citas, "jorge@cliente.example", contact_name="Jorge")
    card("Elena Martín", "elena.martin@cliente.example")
    card("Elena Sanz", "elena.sanz@cliente.example")
    return {**team, "citas": citas, "ana": ana}


def bea(inbox, language: str = "es"):
    return as_person(inbox["bea"], "hub_owner", language=language)


def only(inbox, *permissions: str):
    """Bea with only ``permissions`` (and the Hub's home), in Spanish: a role the business makes itself."""
    return dataclasses.replace(bea(inbox), permissions=frozenset({"base.view_home", *permissions}))


def fields_of(plan: dict) -> dict:
    return {field["name"]: field["value"] for field in plan["confirm"]["fields"]}


def card_of(write: str, arguments: dict, ctx) -> dict:
    drawn = cards.card(get(write), arguments, ctx.language, ctx)
    return {field["name"]: field["value"] for field in drawn["fields"]}


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
@pytest.mark.parametrize("language", ["es", "en"])
def test_a_conversation_said_by_its_subject_is_shown_as_the_inbox_calls_it(inbox, write, extra, language):
    """«presupuesto de la cocina» is «Ana López», the card the conversation is joined to: never the words said."""
    said = card_of(write, {"conversation": "presupuesto de la cocina", **extra}, bea(inbox, language))
    assert said["conversation"] == "Ana López"


@pytest.mark.parametrize("language", ["es", "en"])
def test_the_person_and_the_card_said_by_words_are_shown_as_found(inbox, language):
    """«luis» is «Luis Gil», «me» is Bea herself and «martín» the card «Elena Martín»."""
    ctx = bea(inbox, language)
    assigned = card_of(ASSIGN, {"conversation": "Jorge", "assignee": "luis"}, ctx)
    assert (assigned["conversation"], assigned["assignee"]) == ("Jorge", "Luis Gil")
    assert card_of(ASSIGN, {"conversation": "Jorge", "assignee": "me"}, ctx)["assignee"] == "Bea Soler"
    joined = card_of(LINK, {"conversation": "Jorge", "customer": "martín"}, ctx)
    assert (joined["conversation"], joined["customer"]) == ("Jorge", "Elena Martín")


def test_with_nobody_at_hand_the_card_says_the_words_as_said(inbox):
    """An automation's card has no person to read as: it says what was said rather than leaving it out."""
    drawn = cards.card(get(ASSIGN), {"conversation": "Jorge", "assignee": "luis"}, "en")
    assert {field["name"]: field["value"] for field in drawn["fields"]} == {"conversation": "Jorge", "assignee": "luis"}


