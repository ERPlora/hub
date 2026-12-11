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
from base import assistant
from base.tenancy.tests.business import HUB_DB
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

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
    drawn = assistant.cards.card(get(write), arguments, language, ctx or ctx_for(language=language))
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


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_words_several_conversations_fit_draw_no_card(inbox, write, extra):
    receive("wamid.3", "34600777666", contact_name="Jorge")
    plan = turn_as(ctx_for(language="es"), call(write, {"conversation": "Jorge", **extra}))
    no_card_but_the_model_hears(plan, "whatsapp_inbox.conversation_ambiguous")


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_words_no_conversation_fits_draw_no_card(inbox, write, extra):
    plan = turn_as(ctx_for(language="es"), call(write, {"conversation": "Raúl", **extra}))
    no_card_but_the_model_hears(plan, "whatsapp_inbox.conversation_not_found")


@pytest.mark.parametrize(
    ("write", "arguments", "code"),
    [
        ("whatsapp_inbox.conversation.assign", {"conversation": "Jorge", "assignee": "Marta"}, "invalid_payload"),
        ("whatsapp_inbox.conversation.assign", {"conversation": "Jorge", "assignee": "Nadia"}, "invalid_payload"),
        (LINK, {"conversation": "Jorge", "customer": "Elena"}, "customer.customer_ambiguous"),
        (LINK, {"conversation": "Jorge", "customer": "Raúl"}, "customer.customer_unavailable"),
    ],
)
def test_a_person_or_a_card_several_fit_or_none_does_draws_no_card(inbox, write, arguments, code):
    plan = turn_as(ctx_for(language="es"), call(write, arguments))
    no_card_but_the_model_hears(plan, code)


def test_a_card_several_fit_is_asked_about_before_the_conversation_as_joining_finds_it_first(inbox):
    """Joining looks the card up before the conversation: with both said loosely, the model asks about the card."""
    receive("wamid.3", "34600777666", contact_name="Jorge")
    arguments = {"conversation": "Jorge", "customer": "Elena"}
    plan = turn_as(ctx_for(language="es"), call("whatsapp_inbox.conversation.link_customer", arguments))
    no_card_but_the_model_hears(plan, "customer.customer_ambiguous")


def test_with_nobody_at_hand_the_card_says_the_words_as_said(inbox):
    """An automation's card has no person to read as: it says what was said rather than leaving it out."""
    drawn = assistant.cards.card(
        get("whatsapp_inbox.conversation.assign"), {"conversation": "Jorge", "assignee": "luis"}, "en"
    )
    assert {field["name"]: field["value"] for field in drawn["fields"]} == {"conversation": "Jorge", "assignee": "luis"}


def test_a_template_to_a_number_never_written_to_draws_its_card():
    """Positive control of the conversation's check: a number, no conversation said, nothing to find."""
    connect()
    arguments = {"to": "+34600999000", "template": {"name": "recordatorio"}, "client_message_id": key()}
    plan = turn_as(ctx_for(language="es"), call("whatsapp_inbox.message.send", arguments))
    assert plan["confirm"]["operation"] == "whatsapp_inbox.message.send"


def only(*permissions: str):
    """A person with only ``permissions`` (and the Hub's home), in Spanish: a role the business makes itself."""
    return dataclasses.replace(ctx_for(language="es"), permissions=frozenset({"base.view_home", *permissions}))


@pytest.mark.parametrize(("write", "extra"), ON_A_CONVERSATION, ids=WRITES)
def test_whoever_may_run_the_write_without_seeing_conversations_gets_its_card_naming_what_it_found(inbox, write, extra):
    """A role the business makes with every permission of the inbox but «Read conversations» (and none of Customers,
    so no number): the writes that do not ask for it draw their card, the conversation named as found; marking read,
    which asks for it, is not theirs."""
    person = only(*(EVERY_INBOX_PERMISSION - {"whatsapp_inbox.view"}))
    plan = turn_as(person, call(write, {"conversation": "ana lopez", **extra}))
    if get(write).permission == "whatsapp_inbox.view":
        assert plan["confirm"] is None
        assert "López" not in str(plan)
        return
    assert plan["confirm"]["operation"] == write
    assert {field["name"]: field["value"] for field in plan["confirm"]["fields"]}["conversation"] == "Ana López"


def test_whoever_only_replies_joins_a_card_by_its_name_without_seeing_customers(inbox):
    """Joining takes the card with the inbox's own permission to reply, never Customers': so does its card, for a
    role that answers the inbox and sees no customer."""
    plan = turn_as(
        only("whatsapp_inbox.reply"),
        call("whatsapp_inbox.conversation.link_customer", {"conversation": "Jorge", "customer": "martín"}),
    )
    assert {field["name"]: field["value"] for field in plan["confirm"]["fields"]}["customer"] == "Elena Martín"


def test_whoever_has_no_permission_of_the_inbox_hears_no_name(inbox):
    accountant = ctx_for("hub_accountant", language="es")
    for write, extra in ON_A_CONVERSATION:
        plan = turn_as(accountant, call(write, {"conversation": "600 111 222", **extra}))
        assert plan["confirm"] is None, write
        assert "López" not in str(plan), write


def test_the_yes_closes_nothing_when_another_conversation_fits_the_words_before_it(inbox):
    """«Jorge» showed Jorge's; before the yes another Jorge writes: the yes closes neither."""
    done = yes_to_its_card(
        ctx_for(language="es"),
        "whatsapp_inbox.conversation.set_status",
        {"conversation": "Jorge", "status": "closed"},
        meanwhile=lambda: receive("wamid.3", "34600777666", contact_name="Jorge"),
    )
    assert [(step["outcome"], step["code"]) for step in done["executed"]] == [
        ("error", "whatsapp_inbox.conversation_ambiguous")
    ]
    assert not Conversation.objects.filter(status=Conversation.Status.CLOSED).exists()


def test_beside_its_id_the_yes_holds_whatever_the_words_fit_meanwhile(inbox):
    """The id wins over the words beside it: a second «Jorge» before the yes changes nothing of what it closes."""
    jorge = Conversation.objects.get(contact_name="Jorge")
    done = yes_to_its_card(
        ctx_for(language="es"),
        "whatsapp_inbox.conversation.set_status",
        {"id": str(jorge.id), "conversation": "Jorge", "status": "closed"},
        meanwhile=lambda: receive("wamid.3", "34600777666", contact_name="Jorge"),
    )
    assert [step["outcome"] for step in done["executed"]] == ["ok"]
    jorge.refresh_from_db()
    assert jorge.status == Conversation.Status.CLOSED
