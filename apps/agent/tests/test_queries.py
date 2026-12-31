"""What the agent's screen reads: where it may work, what it never does and whether the plan includes it."""

import pytest
from live.errors import PermissionDenied

from apps.agent.models import Assignment
from apps.agent.prohibited import BY_OPERATION
from control.models.hubs import Hub

from .conftest import HUB_DB, A, ctx_for, run, turn_off, with_replies


@HUB_DB
def test_the_apps_it_can_be_assigned_to_with_their_state():
    Assignment.objects.create(app="flow")
    turn_off("whatsapp_inbox")
    rows = {row.app: row for row in run("agent.assignment.list").rows}
    assert {app: (row.name, row.active, row.assigned) for app, row in rows.items()} == {
        "whatsapp_inbox": ("WhatsApp inbox", False, False),
        "flow": ("Automations", True, True),
    }
    assert all(row.icon and row.work for row in rows.values())


@HUB_DB
def test_they_are_said_in_the_reader_s_language():
    rows = {row.app: row.name for row in run("agent.assignment.list", ctx=ctx_for(language="es")).rows}
    assert rows["flow"] == "Automatizaciones"


@HUB_DB
def test_the_forbidden_list_is_grouped_with_its_reasons_and_its_operations():
    groups = run("agent.prohibition.list", ctx=ctx_for(language="es")).groups
    assert {name for group in groups for entry in group.entries for name in entry.operations} == set(BY_OPERATION)
    money = groups[0]
    assert (money.key, money.title) == ("money", "Dinero")
    assert money.entries[0].title == "Cobrar"
    assert money.entries[0].reason


@HUB_DB
def test_the_plan_says_how_many_replies_a_month():
    with_replies(2000)
    assert run("agent.plan.get").model_dump() == {"included": True, "replies_per_month": 2000, "missing": None}


@HUB_DB
def test_the_plan_says_why_there_is_no_agent():
    with_replies(0)
    assert run("agent.plan.get").model_dump() == {"included": False, "replies_per_month": 0, "missing": "plan"}
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    assert run("agent.plan.get").missing == "demo"


@HUB_DB
@pytest.mark.parametrize("name", ["agent.assignment.list", "agent.prohibition.list", "agent.plan.get"])
def test_a_manager_does_not_read_it(name):
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for("hub_manager"))
