"""The people of the team in the inbox are named as the rest of the Hub names them: «My profile», else their account's
name, else what goes before the «@» of their e-mail. The agents to assign, who a conversation is with and who sent a
message, and the assistant assigns by the name it reads."""

import pytest
import respx

from apps.whatsapp_inbox.tests.conftest import HUB_DB, answering, conv, ctx_for, ready, receive, run, send
from base.models.profile import Profile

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


@respx.mock
def test_a_message_names_who_sent_it(employee):
    c = ready()
    answering()

    sent = send({"id": str(c.id), "text": "Sí, mañana a las 10"}, ctx_for("hub_employee", actor=employee))

    assert sent.sent_by_name == "QA Empleado"
    page = run("whatsapp_inbox.message.list", {"id": str(c.id)})
    assert [row.sent_by_name for row in page.rows if row.direction == "outbound"] == ["QA Empleado"]
