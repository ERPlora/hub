"""The people of the team in the inbox are named as the rest of the Hub names them: «My profile», else their account's
name, else what goes before the «@» of their e-mail. The agents to assign, who a conversation is with and who sent a
message, and the assistant assigns by the name it reads."""

import pytest
import respx
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import Conflict

from apps.whatsapp_inbox.tests.conftest import HUB_DB, answering, conv, ctx_for, ready, receive, run, send
from base.models.profile import Profile
from base.tenancy.context import current_alias
from base.tests.staff_named import named_only_in_staff, one_read_of_staff, staff_reads

pytestmark = HUB_DB


@pytest.fixture
def employee(make_user):
    """An employee as erplora.com hands her over: her account named by what goes before the «@» of her address, and
    «QA Empleado» in «My profile»."""
    person = make_user("saas:2", first_name="nombre+empleado", email="nombre+empleado@example.com")
    Profile.objects.create(username=person.username, first_name="QA", last_name="Empleado")
    return person


def test_the_agents_are_named_searched_and_sorted_by_the_name_they_show(employee, make_user):
    make_user("saas:1", first_name="Olga Ruiz", role="hub_manager")

    assert [agent.name for agent in run("whatsapp_inbox.agent.list", {}).rows] == ["Olga Ruiz", "QA Empleado"]
    assert [agent.id for agent in run("whatsapp_inbox.agent.list", {"search": "QA Emp"}).rows] == [employee.person.id]


def test_a_conversation_is_assigned_by_the_name_its_agent_shows_and_named_by_it(employee, make_user):
    receive("wamid.1")
    manager = ctx_for("hub_manager", actor=make_user("boss", role="hub_manager"))

    out = run("whatsapp_inbox.conversation.assign", {"conversation": "Ana", "assignee": "QA Empleado"}, manager)

    assert (out.assigned_to_id, out.assigned_to_name) == (employee.person.id, "QA Empleado")
    assert [row.assigned_to_name for row in run("whatsapp_inbox.conversation.list", {}).rows] == ["QA Empleado"]
    assert run("whatsapp_inbox.conversation.detail", {"id": str(conv().id)}).assigned_to_name == "QA Empleado"

    taker = ctx_for("hub_employee", actor=make_user("saas:3", first_name="Luis"))
    with pytest.raises(Conflict) as taken:
        run("whatsapp_inbox.conversation.assign", {"conversation": "Ana", "assignee": "me"}, taker)
    assert "QA Empleado" in str(taken.value)


def test_a_conversation_is_assigned_by_the_first_word_of_the_name_its_agent_shows(employee, make_user):
    receive("wamid.1")
    manager = ctx_for("hub_manager", actor=make_user("boss", role="hub_manager"))

    out = run("whatsapp_inbox.conversation.assign", {"conversation": "Ana", "assignee": "qa"}, manager)

    assert out.assigned_to_id == employee.person.id


def test_the_agents_of_a_page_are_named_by_its_own_queries_however_many_there_are(
    make_user, django_assert_num_queries
):
    business = connections[current_alias()]
    make_user("saas:1", first_name="Ana")
    run("whatsapp_inbox.agent.list", {})  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as one:
        run("whatsapp_inbox.agent.list", {})
    for number in (2, 3):
        make_user(f"saas:{number}", first_name=f"Person {number}")

    with django_assert_num_queries(len(one), connection=business):
        assert len(run("whatsapp_inbox.agent.list", {}).rows) == 3


def test_a_note_names_who_wrote_it(employee):
    receive("wamid.1")

    note = run("whatsapp_inbox.note.add", {"conversation": "Ana", "text": "Call her back"}, ctx_for("hub_employee", actor=employee))

    assert note.author_name == "QA Empleado"


@respx.mock
def test_a_message_names_who_sent_it(employee):
    c = ready()
    answering()

    sent = send({"id": str(c.id), "text": "Sí, mañana a las 10"}, ctx_for("hub_employee", actor=employee))

    assert sent.sent_by_name == "QA Empleado"
    page = run("whatsapp_inbox.message.list", {"id": str(c.id)})
    assert [row.sent_by_name for row in page.rows if row.direction == "outbound"] == ["QA Empleado"]


@respx.mock
def test_the_senders_and_agents_of_a_page_are_named_by_its_own_queries_however_many_there_are(
    make_user, django_assert_num_queries
):
    business = connections[current_alias()]
    c = ready()
    answering()
    send({"id": str(c.id), "text": "One"}, ctx_for("hub_employee", actor=make_user("saas:1", first_name="Ana")))
    receive("wamid.2", phone="34600333444")
    run("whatsapp_inbox.message.list", {"id": str(c.id)})  # the first read of a test also warms what every read shares
    with CaptureQueriesContext(business) as messages:
        run("whatsapp_inbox.message.list", {"id": str(c.id)})
    with CaptureQueriesContext(business) as conversations:
        run("whatsapp_inbox.conversation.list", {})
    for number in (2, 3):
        agent = make_user(f"saas:{number}", first_name=f"Person {number}")
        send({"id": str(c.id), "text": f"Text {number}"}, ctx_for("hub_employee", actor=agent))
    for row in run("whatsapp_inbox.conversation.list", {}).rows:
        manager = ctx_for("hub_manager", actor=make_user(f"boss{row.phone}", role="hub_manager"))
        run("whatsapp_inbox.conversation.assign", {"id": str(row.id), "assignee": "me"}, manager)

    with django_assert_num_queries(len(messages), connection=business):
        assert run("whatsapp_inbox.message.list", {"id": str(c.id)}).total == 4
    with django_assert_num_queries(len(conversations), connection=business):
        assert [row.assigned_to_id is not None for row in run("whatsapp_inbox.conversation.list", {}).rows] == [True] * 2


@pytest.fixture
def irene(make_user):
    """The owner, whose only name is her Staff record."""
    return named_only_in_staff(make_user("saas:7", role="hub_owner"))


def test_an_agent_named_only_in_staff_is_listed_searched_and_assigned_by_that_name(irene, make_user):
    receive("wamid.1")
    make_user("saas:1", first_name="Zoe", role="hub_manager")
    owner = ctx_for("hub_owner", actor=irene)

    assert [agent.name for agent in run("whatsapp_inbox.agent.list", {}).rows] == ["Irene Propietaria", "Zoe"]
    assert [agent.id for agent in run("whatsapp_inbox.agent.list", {"search": "propiet"}).rows] == [irene.person.id]
    for said in ("Irene Propietaria", "irene"):
        out = run("whatsapp_inbox.conversation.assign", {"conversation": "Ana", "assignee": said}, owner)
        assert (out.assigned_to_id, out.assigned_to_name) == (irene.person.id, "Irene Propietaria")
    said = run("whatsapp_inbox.conversation.assignee", {"assignee": "Irene Propietaria"}, owner)
    assert said.name == "Irene Propietaria"
    assert [row.assigned_to_name for row in run("whatsapp_inbox.conversation.list", {}).rows] == ["Irene Propietaria"]
    taker = ctx_for("hub_employee", actor=make_user("saas:3", first_name="Luis"))
    with pytest.raises(Conflict) as taken:
        run("whatsapp_inbox.conversation.assign", {"conversation": "Ana", "assignee": "me"}, taker)
    assert "Irene Propietaria" in str(taken.value)


@respx.mock
def test_a_message_and_a_note_of_someone_named_only_in_staff_say_that_name(irene):
    c = ready()
    answering()
    owner = ctx_for("hub_owner", actor=irene)

    sent = send({"id": str(c.id), "text": "Sí, mañana a las 10"}, owner)
    note = run("whatsapp_inbox.note.add", {"id": str(c.id), "text": "Call her back"}, owner)

    listed = run("whatsapp_inbox.message.list", {"id": str(c.id)}).rows
    assert [sent.sent_by_name, note.author_name] == ["Irene Propietaria"] * 2
    assert [row.sent_by_name for row in listed if row.direction == "outbound"] == ["Irene Propietaria"]


@respx.mock
def test_a_page_reads_staff_once_however_many_people_it_names(irene, make_user):
    business = connections[current_alias()]
    c = ready()
    answering()
    people = [irene, *(named_only_in_staff(make_user(f"p{n}"), f"Person {n}", "QA") for n in range(3))]
    for person in people:
        send({"id": str(c.id), "text": "Hola"}, ctx_for("hub_employee", actor=person))

    for name, data in (("agent.list", {}), ("message.list", {"id": str(c.id)}), ("conversation.list", {})):
        with CaptureQueriesContext(business) as queries:
            run(f"whatsapp_inbox.{name}", data)
        assert staff_reads(queries) == one_read_of_staff(), name
