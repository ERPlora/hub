"""A write of the email inbox that takes a conversation, the person it goes to or the customer card it is joined to by
the words a person said shows on its card the one it found, never only those words: «close the kitchen quote email»
says «Conversation: Ana López». The card reads each of them as the write will find it, and the write checks them with
that same read before any card: words several fit, or none, draw no card and the model asks which one; and the yes
holds only for what the card showed (hub#3364, BASE-F97, EMAIL_INBOX-F07, F09, F15, F16, F17, F18, F19)."""

import dataclasses

import pytest
from live.operations import get

from apps.customer.models import Customer
from apps.email_inbox.models import Conversation
from apps.email_inbox.tests.conftest import HUB_DB, as_person, make_account, make_conversation, run
from base import assistant
from base.tests.test_assistant_yes_for_its_card import (
    no_card_but_the_model_hears,
    the_model_hears,
    turn_as,
    yes_to_its_card,
)
from base.tests.test_services_assistant import call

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
    drawn = assistant.cards.card(get(write), arguments, ctx.language, ctx)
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


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_words_several_conversations_fit_draw_no_card(inbox, write, extra):
    make_conversation(inbox["citas"], "jorge@otra.example", contact_name="Jorge")
    plan = turn_as(bea(inbox), call(write, {"conversation": "Jorge", **extra}))
    no_card_but_the_model_hears(plan, "email_inbox.conversation_ambiguous")


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_words_no_conversation_fits_draw_no_card(inbox, write, extra):
    plan = turn_as(bea(inbox), call(write, {"conversation": "Raúl", **extra}))
    no_card_but_the_model_hears(plan, "email_inbox.conversation_not_found")


@pytest.mark.parametrize(
    ("write", "arguments", "code"),
    [
        (ASSIGN, {"conversation": "Jorge", "assignee": "Marta"}, "invalid_payload"),
        (ASSIGN, {"conversation": "Jorge", "assignee": "Nadia"}, "invalid_payload"),
        (LINK, {"conversation": "Jorge", "customer": "Elena"}, "customer.customer_ambiguous"),
        (LINK, {"conversation": "Jorge", "customer": "Raúl"}, "customer.customer_unavailable"),
    ],
)
def test_a_person_or_a_card_several_fit_or_none_does_draws_no_card(inbox, write, arguments, code):
    plan = turn_as(bea(inbox), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


@pytest.mark.parametrize("conversation", ["by words", "by id"])
@pytest.mark.parametrize("person", ["by words", "by id"])
def test_assigning_to_whoever_has_no_access_to_its_account_draws_no_card_and_the_model_hears_why(
    inbox, make_user, conversation, person
):
    """«asigna la conversación de Jorge a Pablo», and Pablo works in the business but does not reach citas@: assigning
    would refuse it after the yes, so the card is never drawn and the model tells the person why."""
    pablo = make_user("pablo", first_name="Pablo", last_name="Vera")
    jorge = Conversation.objects.get(contact_name="Jorge")
    to_pablo = {"assignee": "Pablo"} if person == "by words" else {"assignee_id": str(pablo.person.id)}
    of_jorge = {"conversation": "Jorge"} if conversation == "by words" else {"id": str(jorge.id)}
    plan = turn_as(bea(inbox), call(ASSIGN, {**of_jorge, **to_pablo}))
    no_card_but_the_model_hears(plan, "invalid_payload")
    assert the_model_hears(plan)["message"] == "Pablo Vera has no access to this email account."


def test_a_card_several_fit_is_asked_about_before_the_conversation_as_joining_finds_it_first(inbox):
    """Joining looks the card up before the conversation: with both said loosely, the model asks about the card."""
    make_conversation(inbox["citas"], "jorge@otra.example", contact_name="Jorge")
    plan = turn_as(bea(inbox), call(LINK, {"conversation": "Jorge", "customer": "Elena"}))
    no_card_but_the_model_hears(plan, "customer.customer_ambiguous")


def test_with_nobody_at_hand_the_card_says_the_words_as_said(inbox):
    """An automation's card has no person to read as: it says what was said rather than leaving it out."""
    drawn = assistant.cards.card(get(ASSIGN), {"conversation": "Jorge", "assignee": "luis"}, "en")
    assert {field["name"]: field["value"] for field in drawn["fields"]} == {"conversation": "Jorge", "assignee": "luis"}


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_whoever_has_only_the_write_s_permission_gets_its_card_naming_what_it_found(inbox, write, extra):
    """A role the business makes with only the permission of the write (and none of Customers): its card names the
    conversation as found."""
    plan = turn_as(only(inbox, get(write).permission), call(write, {"conversation": "presupuesto de la cocina", **extra}))
    assert plan["confirm"]["operation"] == write, plan["executed"]
    assert fields_of(plan)["conversation"] == "Ana López"


def test_whoever_only_replies_gets_the_cards_naming_the_person_and_the_card_found(inbox):
    """Assigning and joining take the person and the card with the inbox's own permission to reply, never Customers':
    so do their cards, for a role that answers the inbox and sees no customer."""
    replier = only(inbox, "email_inbox.reply")
    assigned = turn_as(replier, call(ASSIGN, {"conversation": "Jorge", "assignee": "luis"}))
    assert fields_of(assigned)["assignee"] == "Luis Gil"
    joined = turn_as(replier, call(LINK, {"conversation": "Jorge", "customer": "martín"}))
    assert fields_of(joined)["customer"] == "Elena Martín"


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_every_other_permission_of_the_inbox_draws_no_card_and_names_nothing(inbox, write, extra):
    others = only(inbox, *(EVERY_INBOX_PERMISSION - {get(write).permission}))
    plan = turn_as(others, call(write, {"conversation": "presupuesto de la cocina", **extra}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert [(row["outcome"], row["code"]) for row in plan["executed"]] == [("refused", "not_available")]
    assert "López" not in str(plan)


def test_the_yes_closes_nothing_when_another_conversation_fits_the_words_before_it(inbox):
    """«Jorge» showed Jorge's; before the yes another Jorge writes: the yes closes neither."""
    done = yes_to_its_card(
        bea(inbox),
        "email_inbox.conversation.set_status",
        {"conversation": "Jorge", "status": "closed"},
        meanwhile=lambda: make_conversation(inbox["citas"], "jorge@otra.example", contact_name="Jorge"),
    )
    assert [(step["outcome"], step["code"]) for step in done["executed"]] == [
        ("error", "email_inbox.conversation_ambiguous")
    ]
    assert not Conversation.objects.filter(status=Conversation.Status.CLOSED).exists()


def test_beside_its_id_the_yes_holds_whatever_the_words_fit_meanwhile(inbox):
    """The id wins over the words beside it: a second «Jorge» before the yes changes nothing of what it closes."""
    jorge = Conversation.objects.get(contact_name="Jorge")
    done = yes_to_its_card(
        bea(inbox),
        "email_inbox.conversation.set_status",
        {"id": str(jorge.id), "conversation": "Jorge", "status": "closed"},
        meanwhile=lambda: make_conversation(inbox["citas"], "jorge@otra.example", contact_name="Jorge"),
    )
    assert [step["outcome"] for step in done["executed"]] == ["ok"]
    jorge.refresh_from_db()
    assert jorge.status == Conversation.Status.CLOSED
