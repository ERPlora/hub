"""The agent works in every app that gives it work, and the owner removes it from one or assigns it again."""

import pytest
from live.errors import AppInactive, InvalidPayload, PermissionDenied
from live.models import OutboxEvent

from apps.agent.models import Assignment
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, run, turn_off

#: The apps that give the agent work today.
EVERY = {"flow", "whatsapp_inbox"}
ASSIGN, UNASSIGN = "agent.assignment.assign", "agent.assignment.unassign"


def assigned() -> set[str]:
    return {row.app for row in run("agent.assignment.list").rows if row.assigned}


def events() -> list[tuple[str, dict]]:
    return list(OutboxEvent.objects.filter(name__startswith="agent.").order_by("created_at", "id").values_list("name", "payload"))


@HUB_DB
def test_it_works_in_every_app_that_gives_it_work_until_it_is_removed():
    assert assigned() == EVERY
    answer = run(UNASSIGN, {"app": "flow"})
    assert (answer.app, answer.active, answer.assigned) == ("flow", True, False)
    assert assigned() == EVERY - {"flow"}
    assert run(ASSIGN, {"app": "flow"}).assigned is True
    assert assigned() == EVERY
    assert events() == [("agent.assignment.unassigned", {"app": "flow"}), ("agent.assignment.assigned", {"app": "flow"})]


@HUB_DB
def test_doing_it_again_changes_and_tells_nothing():
    assert run(ASSIGN, {"app": "flow"}).assigned is True
    assert events() == []
    run(UNASSIGN, {"app": "flow"})
    assert run(UNASSIGN, {"app": "flow"}).assigned is False
    assert len(events()) == 1


@HUB_DB
@pytest.mark.parametrize("operation", [ASSIGN, UNASSIGN])
@pytest.mark.parametrize("app", ["task", "invented"])
def test_an_app_with_no_work_for_it_is_refused(operation, app):
    with pytest.raises(InvalidPayload) as caught:
        run(operation, {"app": app})
    assert caught.value.code == "agent.no_work"
    assert set(caught.value.fields) == {"app"}
    assert assigned() == EVERY


@HUB_DB
def test_an_app_that_is_off_is_not_assigned_again_but_can_be_removed():
    turn_off("flow")
    assert run(UNASSIGN, {"app": "flow"}).assigned is False
    with pytest.raises(AppInactive) as caught:
        run(ASSIGN, {"app": "flow"}, ctx_for(language="es"))
    assert "Automatizaciones" in caught.value.message
    assert assigned() == EVERY - {"flow"}


@HUB_DB
@pytest.mark.parametrize("operation", [ASSIGN, UNASSIGN])
def test_a_manager_does_not_decide_it(operation):
    with pytest.raises(PermissionDenied):
        run(operation, {"app": "flow"}, ctx_for("hub_manager"))


@HUB_DB
def test_one_business_s_choice_stays_in_it(hub_b):
    run(UNASSIGN, {"app": "flow"})
    with use_hub(hub_b):
        assert run("agent.assignment.list", ctx=ctx_for(scope=B)).rows
        assert not Assignment.objects.exists()


@HUB_DB
def test_it_thinks_the_normal_way_until_the_business_asks_for_more():
    assert run("agent.settings.get").level == "normal"
    assert run("agent.settings.update", {"level": "deep"}).level == "deep"
    assert run("agent.settings.update", {"level": "deep"}).level == "deep"
    assert run("agent.settings.get").level == "deep"
    assert events() == [("agent.settings.updated", {"level": "deep"})]


@HUB_DB
@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_only_who_manages_the_agent_changes_how_much_it_thinks(role):
    with pytest.raises(PermissionDenied):
        run("agent.settings.update", {"level": "deep"}, ctx_for(role))


@HUB_DB
def test_each_business_has_its_own_level(hub_b):
    run("agent.settings.update", {"level": "deep"})
    with use_hub(hub_b):
        assert run("agent.settings.get", ctx=ctx_for(scope=B)).level == "normal"
