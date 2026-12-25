"""The people of the team in the email inbox are named by their Staff record when nothing else names them, never by what
goes before the «@» of their address, and a page of them reads Staff once."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.errors import Conflict, InvalidPayload

from apps.email_inbox.models import Draft, Message
from base.tenancy.context import current_alias
from base.tests.staff_named import named_only_in_staff, one_read_of_staff, staff_reads

from .conftest import HUB_DB, as_person, make_account, make_conversation, run
from .drafting import send, written

pytestmark = HUB_DB

IRENE = "Irene Propietaria"


@pytest.fixture
def irene(make_user):
    """The owner, whose only name is her Staff record."""
    return named_only_in_staff(make_user("irene", role="hub_owner"))


@pytest.fixture
def shared(irene, luis):
    """citas@, connected by Irene, which she and Luis see."""
    return make_account("citas@salon.example", people=(irene.person, luis.person), connected_by=irene.person)


@pytest.fixture
def lucia(shared):
    return make_conversation(shared, "lucia@cliente.example", contact_name="Lucía Ferrer", subject="Cena")


def test_the_people_of_an_account_and_who_connected_it(irene, shared):
    [account] = run("email_inbox.account.list", {"settings": True}, as_person(irene, "hub_owner")).rows

    assert [person.name for person in account.people] == [IRENE, "Luis Gil"]
    assert account.connected_by.name == IRENE


def test_the_agents_are_listed_and_searched_by_it(irene, shared):
    asked = {"account_id": str(shared.id)}

    assert [agent.name for agent in run("email_inbox.agent.list", asked, as_person(irene)).rows] == [IRENE, "Luis Gil"]
    found = run("email_inbox.agent.list", {**asked, "search": "propiet"}, as_person(irene)).rows
    assert [agent.id for agent in found] == [irene.person.id]


def test_a_conversation_is_assigned_by_it_and_says_it(irene, lucia):
    owner = as_person(irene, "hub_owner")

    out = run("email_inbox.conversation.assign", {"id": str(lucia.id), "assignee": IRENE}, owner)

    assert (out.assigned_to_id, out.assigned_to_name) == (irene.person.id, IRENE)
    listed = run("email_inbox.conversation.list", {}, owner).rows
    assert [row.assigned_to_name for row in listed] == [IRENE]


def test_someone_without_access_to_the_account_is_refused_by_it(irene, lucia, make_user):
    named_only_in_staff(make_user("bea"), "Bea", "Ruiz")

    with pytest.raises(InvalidPayload) as refused:
        run("email_inbox.conversation.assign", {"id": str(lucia.id), "assignee": "Bea Ruiz"}, as_person(irene, "hub_owner"))
    assert "Bea Ruiz" in str(refused.value)


def test_a_draft_says_whose_it_is(irene, luis, lucia):
    draft = written(irene, lucia)

    seen = run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(luis))
    [row] = run("email_inbox.conversation.list", {}, as_person(luis)).rows
    with pytest.raises(Conflict) as refused:
        send(luis, draft)

    assert (seen.draft.author_name, row.draft_author_name) == (IRENE, IRENE)
    assert IRENE in str(refused.value)


def test_an_email_sent_and_a_note_are_signed_with_it(irene, lucia):
    owner = as_person(irene, "hub_owner")
    message = {"conversation_id": str(lucia.id), "text": "El viernes", "send_key": "0193f0a0-0000-7000-8000-000000000001"}
    run("email_inbox.message.send", message, owner)
    note = run("email_inbox.note.add", {"id": str(lucia.id), "text": "Call her"}, owner)

    sent = Message.objects.get(conversation=lucia)
    assert (sent.from_name, sent.sent_by_name, note.author_name) == (IRENE, IRENE, IRENE)


def test_a_page_reads_staff_once_however_many_people_it_names(irene, shared, make_user):
    scheduled = make_conversation(shared, "eva@cliente.example")
    for number in range(3):
        person = named_only_in_staff(make_user(f"p{number}"), f"Person {number}", "QA").person
        account = make_account(f"box{number}@salon.example", people=(irene.person, person), connected_by=person)
        make_conversation(account, f"c{number}@cliente.example", assigned_to=person)
        Draft.objects.create(
            account=shared,
            conversation=scheduled,
            author=person,
            text="Hola",
            status=Draft.Status.SCHEDULED,
            send_at=timezone.now(),
            send_key=f"0193f0a0-0000-7000-8000-00000000010{number}",
        )
    owner = as_person(irene, "hub_owner")

    for name, data in (
        ("agent.list", {}),
        ("conversation.list", {}),
        ("draft.for_conversation", {"conversation_id": str(scheduled.id)}),
    ):
        with CaptureQueriesContext(connections[current_alias()]) as queries:
            run(f"email_inbox.{name}", data, owner)
        assert staff_reads(queries) <= one_read_of_staff() * (2 if name == "conversation.list" else 1), name
    with CaptureQueriesContext(connections[current_alias()]) as one:
        run("email_inbox.account.list", {"settings": True}, owner)
    assert staff_reads(one) == one_read_of_staff() * 2  # who sees the accounts and who connected them
