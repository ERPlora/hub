"""What the agent's screen reads: where it may work, what it never does and whether the plan includes it."""

import pytest
from live.errors import OperationError, PermissionDenied

from apps.agent.prohibited import GROUPS
from base.tests.agent_turns import QUOTA, USAGE
from base.tests.fake_gateway import gateway
from control.models.hubs import Hub

from .conftest import HUB_DB, HUB_DB_COMMITTED, A, ctx_for, run, turn_off, with_replies

__all__ = ["gateway"]


@HUB_DB
def test_the_apps_it_can_be_assigned_to_with_their_state():
    turn_off("whatsapp_inbox")
    rows = {row.app: row for row in run("agent.assignment.list").rows}
    assert {app: (row.name, row.active, row.assigned) for app, row in rows.items()} == {
        "whatsapp_inbox": ("WhatsApp inbox", False, True),
        "flow": ("Automations", True, True),
    }
    assert all(row.icon and row.work for row in rows.values())


@HUB_DB
def test_they_are_said_in_the_reader_s_language():
    rows = {row.app: row.name for row in run("agent.assignment.list", ctx=ctx_for(language="es")).rows}
    assert rows["flow"] == "Automatizaciones"


@HUB_DB
def test_the_forbidden_list_is_whole_and_grouped_with_its_reasons():
    groups = run("agent.prohibition.list", ctx=ctx_for(language="es")).groups
    assert [(group.key, len(group.entries)) for group in groups] == [(group.key, len(group.entries)) for group in GROUPS]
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
@pytest.mark.parametrize("name", ["agent.assignment.list", "agent.prohibition.list", "agent.plan.get", "agent.usage.get", "agent.settings.get"])
def test_a_manager_does_not_read_it(name):
    with pytest.raises(PermissionDenied):
        run(name, ctx=ctx_for("hub_manager"))


@HUB_DB_COMMITTED  # the level is read in a thread of its own (base.outbound.apart)
def test_the_month_is_told_as_erplora_com_counts_it(gateway):
    gateway.reply(USAGE, json={**QUOTA, "used": 340, "limit": 1000})
    assert run("agent.usage.get").model_dump(mode="json") == {
        "used": 340, "limit": 1000, "resets_at": "2026-11-01T00:00:00Z", "spent": False,
    }
    assert gateway.sent(USAGE)[0].body == {"hub": A.key}


@HUB_DB
@pytest.mark.parametrize("reply", [{"status": 503, "json": {"error": {"code": "x"}}}, {"json": {"used": None, "limit": 3}}])
def test_a_month_that_cannot_be_read_is_an_error_never_a_number_made_up(gateway, reply):
    gateway.reply(USAGE, **reply)
    with pytest.raises(OperationError) as caught:
        run("agent.usage.get")
    assert (caught.value.status, caught.value.code) == (503, "agent.usage_unavailable")


@HUB_DB_COMMITTED  # the level is read in a thread of its own (base.outbound.apart)
@pytest.mark.parametrize(
    ("level", "used", "spent"), [("normal", 999, False), ("normal", 1000, True), ("deep", 998, False), ("deep", 999, True)]
)
def test_the_month_is_spent_when_another_answer_as_it_thinks_now_does_not_fit(gateway, level, used, spent):
    run("agent.settings.update", {"level": level})
    gateway.reply(USAGE, json={**QUOTA, "used": used})
    month = run("agent.usage.get")
    assert (month.used, month.spent) == (used, spent)
