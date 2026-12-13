"""The reads that find what a write of the WhatsApp inbox takes by the words a person said, as that write finds it
(BASE-F97, WHATSAPP_INBOX-F05, F07, F37): the conversation by its number or its customer's name, the person of the
team it goes to and the customer card it is joined to. One that fits is named; several, or none, are refused with the
write's own code; nothing said finds nothing. Each asks no more than the writes it checks before their card."""

import dataclasses

import pytest
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.operations import get

from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.tests.conftest import NOW, card, ctx_for, receive, run
from base import assistant
from base.models import HubUser
from base.tenancy.tests.business import HUB_DB

pytestmark = HUB_DB

FIND = "whatsapp_inbox.conversation.find"
ASSIGNEE = "whatsapp_inbox.conversation.assignee"
CUSTOMER = "whatsapp_inbox.conversation.customer"

#: Every permission of the inbox: the conversation's read takes any of those of the writes it checks.
INBOX = {
    "whatsapp_inbox.view",
    "whatsapp_inbox.reply",
    "whatsapp_inbox.assign",
    "whatsapp_inbox.configure",
    "whatsapp_inbox.erase",
}
CONVERSATION_WRITES = ("whatsapp_inbox.view", "whatsapp_inbox.reply", "whatsapp_inbox.erase")


def read(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


def only(*permissions: str):
    """An admin with only ``permissions`` (and the Hub's home): a role the business makes itself."""
    return dataclasses.replace(ctx_for(), permissions=frozenset({"base.view_home", *permissions}))


def conversation(wa_id: str = "wamid.1", phone: str = "34600111222", name: str = "Ana") -> Conversation:
    return Conversation.objects.get(pk=receive(wa_id, phone, contact_name=name).conversation_id)


# ── The conversation ──────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_conversation_is_found_by_its_number_or_its_customer_s_name_and_named_as_the_inbox_calls_it():
    ana = conversation()
    lopez = card("Ana López", "600999888")
    run("whatsapp_inbox.conversation.link_customer", {"id": str(ana.id), "customer_id": str(lopez.id)})
    for said in ("600 111 222", "+34600111222", "ana lópez", "Ana"):
        found = read(FIND, {"conversation": said})
        assert (found.id, found.display_name) == (ana.id, "Ana López"), said


def test_words_several_conversations_fit_are_refused_as_the_write_refuses_them():
    conversation("wamid.1", "34600111222", "Ana")
    conversation("wamid.2", "34600333444", "Ana")
    with pytest.raises(Conflict) as several:
        read(FIND, {"conversation": "Ana"})
    assert several.value.code == "whatsapp_inbox.conversation_ambiguous"


def test_words_no_conversation_fits_are_refused_as_the_write_refuses_them():
    conversation()
    with pytest.raises(NotFound) as none:
        read(FIND, {"conversation": "Jorge"})
    assert none.value.code == "whatsapp_inbox.conversation_not_found"


def test_a_message_to_a_number_says_no_conversation_and_finds_none():
    """A template to a number never written to names no conversation: the read finds nothing, refuses nothing."""
    found = read(FIND, {})
    assert (found.id, found.display_name) == (None, "")


def test_by_its_id_it_finds_even_an_erased_conversation_as_erasing_it_again_does():
    ana = conversation()
    assert read(FIND, {"id": str(ana.id)}).id == ana.id  # positive control
    Conversation.objects.filter(pk=ana.pk).update(erased_at=NOW)
    assert read(FIND, {"id": str(ana.id)}).id == ana.id
    with pytest.raises(NotFound):
        read(FIND, {"conversation": "Ana"})


@pytest.mark.parametrize("permission", CONVERSATION_WRITES)
def test_the_conversation_is_found_for_whoever_may_run_any_write_it_checks(permission):
    """Marking read asks to see conversations, answering, noting or assigning to reply, erasing to erase: whoever has
    only one of them gets the card of their write."""
    ana = conversation()
    assert read(FIND, {"conversation": "Ana"}, only(permission)).id == ana.id


def test_every_other_permission_of_the_inbox_together_does_not_find_a_conversation():
    conversation()
    with pytest.raises(PermissionDenied):
        read(FIND, {"conversation": "Ana"}, only(*(INBOX - set(CONVERSATION_WRITES))))


# ── The person it goes to ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_person_is_found_as_a_colleague_calls_them_or_as_me(make_user):
    boss = make_user("boss", first_name="Bea", last_name="Soler")
    marta = make_user("marta", first_name="Marta", last_name="Ruiz", email="marta@example.com")
    for said in ("marta", "Marta Ruiz", "marta@example.com"):
        found = read(ASSIGNEE, {"assignee": said})
        assert (found.id, found.name) == (marta.person.id, "Marta Ruiz"), said
    me = read(ASSIGNEE, {"assignee": "me"}, ctx_for("hub_manager", actor=boss))
    assert (me.id, me.name) == (boss.person.id, "Bea Soler")
    assert read(ASSIGNEE, {"assignee_id": str(marta.person.id)}).name == "Marta Ruiz"


def test_me_is_the_caller_s_own_row_and_the_read_makes_none(make_user):
    """The read runs READ ONLY: a person whose row the business's database does not have yet is nobody it can name,
    and it makes none (assigning makes it)."""
    newcomer = make_user("nadia", first_name="Nadia")
    HubUser.objects.filter(username="nadia").delete()
    with pytest.raises(InvalidPayload) as nobody:
        read(ASSIGNEE, {"assignee": "me"}, ctx_for("hub_manager", actor=newcomer))
    assert set(nobody.value.fields) == {"assignee"}
    assert not HubUser.objects.filter(username="nadia").exists()


def test_a_name_of_several_people_or_of_nobody_is_refused_as_assigning_refuses_it(make_user):
    make_user("marta", first_name="Marta", last_name="Ruiz")
    make_user("marta.gil", first_name="Marta", last_name="Gil")
    for said, refusal in (("Marta", "Several people"), ("Nadia", "Nobody in this business")):
        with pytest.raises(InvalidPayload) as refused:
            read(ASSIGNEE, {"assignee": said})
        assert set(refused.value.fields) == {"assignee"}
        assert str(refused.value.fields["assignee"]).startswith(refusal), said


@pytest.mark.parametrize("said", [{"unassign": True}, {}])
def test_unassigning_or_nobody_said_finds_nobody(said):
    found = read(ASSIGNEE, said)
    assert (found.id, found.name) == (None, "")


def test_the_person_is_found_for_whoever_may_assign_and_for_nobody_else(make_user):
    make_user("marta", first_name="Marta", last_name="Ruiz")
    assert read(ASSIGNEE, {"assignee": "marta"}, only("whatsapp_inbox.reply")).name == "Marta Ruiz"
    with pytest.raises(PermissionDenied):
        read(ASSIGNEE, {"assignee": "marta"}, only(*(INBOX - {"whatsapp_inbox.reply"})))


# ── The customer card ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_card_is_found_by_its_name_phone_or_email():
    lopez = card("Ana López", "600999888", email="ana@example.com")
    for said in ("Ana López", "600 999 888", "ana@example.com"):
        found = read(CUSTOMER, {"customer": said})
        assert (found.id, found.name) == (lopez.id, "Ana López"), said
    assert read(CUSTOMER, {"customer_id": str(lopez.id)}).name == "Ana López"


def test_a_card_several_fit_or_none_does_is_refused_as_joining_refuses_it():
    card("Ana López", "600999888")
    card("Ana Pérez", "600777666")
    with pytest.raises(Conflict) as several:
        read(CUSTOMER, {"customer": "Ana"})
    assert several.value.code == "customer.customer_ambiguous"
    with pytest.raises(NotFound) as none:
        read(CUSTOMER, {"customer": "Jorge"})
    assert none.value.code == "customer.customer_unavailable"


@pytest.mark.parametrize("said", [{"unlink": True}, {"create": True}, {}])
def test_unlinking_or_making_the_card_finds_none(said):
    found = read(CUSTOMER, said)
    assert (found.id, found.name) == (None, "")


def test_the_card_is_found_for_whoever_may_join_it_without_seeing_customers():
    """Joining takes the card with the inbox's permission to reply, not with Customers': so does its read."""
    lopez = card("Ana López", "600999888")
    assert read(CUSTOMER, {"customer": "López"}, only("whatsapp_inbox.reply")).id == lopez.id
    with pytest.raises(PermissionDenied):
        read(CUSTOMER, {"customer": "López"}, only(*(INBOX - {"whatsapp_inbox.reply"}), "customer.view"))


@pytest.mark.parametrize("name", [FIND, ASSIGNEE, CUSTOMER])
def test_the_reads_are_no_tool_of_the_assistant_and_have_no_route(name):
    op = get(name)
    assert not assistant.tools.is_tool(op)
    assert not op.expose_api
