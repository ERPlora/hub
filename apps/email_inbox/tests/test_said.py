"""The reads that find what a write of the email inbox takes by the words a person said, as that write finds it
(BASE-F97, EMAIL_INBOX-F07, F09, F15, F16, F17, F18): the conversation by its contact, its card or its subject, the
person of the team it goes to and the customer card it is joined to. One that fits is named; several, or none, are
refused with the write's own code; nothing said finds nothing. Each asks no more than the writes it checks before
their card."""

import dataclasses

import pytest
from live.errors import Conflict, InvalidPayload, NotFound, PermissionDenied
from live.operations import get

from apps.customer.models import Customer
from apps.email_inbox.tests.conftest import HUB_DB, as_person, ctx_for, make_account, make_conversation, run
from base import assistant
from base.models import HubUser

pytestmark = HUB_DB

FIND = "email_inbox.conversation.find"
ASSIGNEE = "email_inbox.conversation.assignee"
CUSTOMER = "email_inbox.conversation.customer"

INBOX = {"email_inbox.view", "email_inbox.reply", "email_inbox.assign", "email_inbox.configure"}
#: Marking read asks to read conversations; moving, assigning, the status, a note and the card, to reply.
CONVERSATION_WRITES = ("email_inbox.view", "email_inbox.reply")


def read(name: str, data: dict, ctx=None):
    op = get(name)
    return op(ctx or ctx_for(), op.input.model_validate(data))


def only(*permissions: str, ctx=None):
    """``ctx`` (the platform's, which reaches every account) with only ``permissions`` and the Hub's home: a role the
    business makes itself."""
    return dataclasses.replace(ctx or ctx_for(), permissions=frozenset({"base.view_home", *permissions}))


def card(name: str, email: str) -> Customer:
    return Customer.objects.get(pk=run("customer.customer.create", {"name": name, "email": email}).id)


@pytest.fixture
def citas():
    return make_account("citas@salon.example")


# ── The conversation ──────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_conversation_is_found_by_its_contact_its_card_its_subject_or_its_address(citas):
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana", subject="Presupuesto de la cocina")
    lopez = card("Ana López", "ana.lopez@cliente.example")
    run("email_inbox.conversation.link_customer", {"id": str(ana.id), "customer_id": str(lopez.id)})
    for said in ("Ana", "ana lópez", "presupuesto de la cocina", "ANA@cliente.example"):
        found = read(FIND, {"conversation": said})
        assert (found.id, found.display_name) == (ana.id, "Ana López"), said
    assert read(FIND, {"id": str(ana.id)}).display_name == "Ana López"


def test_words_several_contacts_fit_are_refused_as_the_write_refuses_them(citas):
    make_conversation(citas, "ana@cliente.example", contact_name="Ana")
    make_conversation(citas, "ana@otra.example", contact_name="Ana")
    with pytest.raises(Conflict) as several:
        read(FIND, {"conversation": "Ana"})
    assert several.value.code == "email_inbox.conversation_ambiguous"


def test_words_no_conversation_fits_are_refused_as_the_write_refuses_them(citas):
    make_conversation(citas, "ana@cliente.example", contact_name="Ana")
    with pytest.raises(NotFound) as none:
        read(FIND, {"conversation": "Jorge"})
    assert none.value.code == "email_inbox.conversation_not_found"


def test_a_conversation_of_an_account_out_of_reach_is_found_by_nobody(make_user, citas):
    """Diego sees only info@: Ana's conversation of citas@ is nothing to him, by her name or by its id."""
    diego = make_user("diego", first_name="Diego")
    make_account("info@salon.example", people=(diego.person,))
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana")
    assert read(FIND, {"conversation": "Ana"}).id == ana.id  # positive control: the platform reaches it
    with pytest.raises(NotFound) as by_name:
        read(FIND, {"conversation": "Ana"}, as_person(diego, "hub_owner"))
    assert by_name.value.code == "email_inbox.conversation_not_found"
    with pytest.raises(NotFound) as by_id:
        read(FIND, {"id": str(ana.id)}, as_person(diego, "hub_owner"))
    assert by_id.value.code == "email_inbox.no_access"


def test_a_contact_without_a_name_is_named_by_their_address_masked_to_whoever_does_not_see_it(citas):
    nameless = make_conversation(citas, "ana.lopez@cliente.example")
    assert read(FIND, {"id": str(nameless.id)}).display_name == "ana.lopez@cliente.example"
    assert read(FIND, {"id": str(nameless.id)}, only("email_inbox.reply")).display_name == "a•••@cliente.example"


@pytest.mark.parametrize("permission", CONVERSATION_WRITES)
def test_the_conversation_is_found_for_whoever_may_run_any_write_it_checks(citas, permission):
    ana = make_conversation(citas, "ana@cliente.example", contact_name="Ana")
    assert read(FIND, {"conversation": "Ana"}, only(permission)).id == ana.id


def test_every_other_permission_of_the_inbox_together_does_not_find_a_conversation(citas):
    make_conversation(citas, "ana@cliente.example", contact_name="Ana")
    with pytest.raises(PermissionDenied):
        read(FIND, {"conversation": "Ana"}, only(*(INBOX - set(CONVERSATION_WRITES))))


# ── The person it goes to ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_person_is_found_as_a_colleague_calls_them_or_as_me(make_user):
    boss = make_user("boss", first_name="Bea", last_name="Soler", role="hub_manager")
    luis = make_user("luis", first_name="Luis", last_name="Gil", email="luis@salon.example")
    for said in ("luis", "Luis Gil", "luis@salon.example"):
        found = read(ASSIGNEE, {"assignee": said})
        assert (found.id, found.name) == (luis.person.id, "Luis Gil"), said
    me = read(ASSIGNEE, {"assignee": "me"}, as_person(boss, "hub_manager"))
    assert (me.id, me.name) == (boss.person.id, "Bea Soler")
    assert read(ASSIGNEE, {"assignee_id": str(luis.person.id)}).name == "Luis Gil"


def test_me_is_the_caller_s_own_row_and_the_read_makes_none(make_user):
    """The read runs READ ONLY: a person whose row the business's database does not have yet is nobody it can name,
    and it makes none (assigning makes it)."""
    newcomer = make_user("nadia", first_name="Nadia")
    HubUser.objects.filter(username="nadia").delete()
    with pytest.raises(InvalidPayload) as nobody:
        read(ASSIGNEE, {"assignee": "me"}, as_person(newcomer, "hub_manager"))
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


def test_unassigning_finds_nobody():
    found = read(ASSIGNEE, {})
    assert (found.id, found.name) == (None, "")


def test_the_person_is_found_for_whoever_may_assign_and_for_nobody_else(make_user):
    make_user("luis", first_name="Luis", last_name="Gil")
    assert read(ASSIGNEE, {"assignee": "luis"}, only("email_inbox.reply")).name == "Luis Gil"
    with pytest.raises(PermissionDenied):
        read(ASSIGNEE, {"assignee": "luis"}, only(*(INBOX - {"email_inbox.reply"})))


# ── The customer card ─────────────────────────────────────────────────────────────────────────────────────────────────


def test_the_card_is_found_by_its_name_or_email_or_its_id():
    lopez = card("Ana López", "ana@example.com")
    for said in ("Ana López", "ana@example.com"):
        found = read(CUSTOMER, {"customer": said})
        assert (found.id, found.name) == (lopez.id, "Ana López"), said
    assert read(CUSTOMER, {"customer_id": str(lopez.id)}).name == "Ana López"


def test_a_card_several_fit_or_none_does_is_refused_as_joining_refuses_it():
    card("Ana López", "ana.lopez@example.com")
    card("Ana Pérez", "ana.perez@example.com")
    with pytest.raises(Conflict) as several:
        read(CUSTOMER, {"customer": "Ana"})
    assert several.value.code == "customer.customer_ambiguous"
    with pytest.raises(NotFound) as none:
        read(CUSTOMER, {"customer": "Jorge"})
    assert none.value.code == "customer.customer_unavailable"


def test_unlinking_or_making_the_card_finds_none():
    found = read(CUSTOMER, {})
    assert (found.id, found.name) == (None, "")


def test_the_card_is_found_for_whoever_may_join_it_without_seeing_customers():
    """Joining takes the card with the inbox's permission to reply, not with Customers': so does its read."""
    lopez = card("Ana López", "ana@example.com")
    assert read(CUSTOMER, {"customer": "López"}, only("email_inbox.reply")).id == lopez.id
    with pytest.raises(PermissionDenied):
        read(CUSTOMER, {"customer": "López"}, only(*(INBOX - {"email_inbox.reply"}), "customer.view"))


@pytest.mark.parametrize("name", [FIND, ASSIGNEE, CUSTOMER])
def test_the_reads_are_no_tool_of_the_assistant_and_have_no_route(name):
    op = get(name)
    assert not assistant.tools.is_tool(op)
    assert not op.expose_api
