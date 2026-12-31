"""The owner assigns the agent to an app or removes it."""

import pytest
from live.errors import AppInactive, InvalidPayload, PermissionDenied
from live.models import OutboxEvent

from apps.agent.models import Assignment
from base.tenancy.context import use_hub

from .conftest import HUB_DB, ctx_for, run, turn_off

ASSIGN, UNASSIGN = "agent.assignment.assign", "agent.assignment.unassign"


def assigned() -> list[str]:
    return list(Assignment.objects.values_list("app", flat=True))


def events() -> list[tuple[str, dict]]:
    return list(OutboxEvent.objects.filter(name__startswith="agent.").order_by("created_at", "id").values_list("name", "payload"))


@HUB_DB
def test_it_is_assigned_to_an_app_and_removed_with_their_events():
    answer = run(ASSIGN, {"app": "flow"})
    assert (answer.app, answer.active, answer.assigned) == ("flow", True, True)
    assert assigned() == ["flow"]
    assert run(UNASSIGN, {"app": "flow"}).assigned is False
    assert assigned() == []
    assert events() == [("agent.assignment.assigned", {"app": "flow"}), ("agent.assignment.unassigned", {"app": "flow"})]


@HUB_DB
def test_doing_it_again_changes_and_tells_nothing():
    run(ASSIGN, {"app": "flow"})
    assert run(ASSIGN, {"app": "flow"}).assigned is True
    run(UNASSIGN, {"app": "flow"})
    assert run(UNASSIGN, {"app": "flow"}).assigned is False
    assert len(events()) == 2


@HUB_DB
@pytest.mark.parametrize("operation", [ASSIGN, UNASSIGN])
@pytest.mark.parametrize("app", ["task", "invented"])
def test_an_app_with_no_work_for_it_is_refused(operation, app):
    with pytest.raises(InvalidPayload) as caught:
        run(operation, {"app": app})
    assert caught.value.code == "agent.no_work"
    assert set(caught.value.fields) == {"app"}
    assert assigned() == []


@HUB_DB
def test_an_app_that_is_off_is_not_assigned_but_can_be_removed():
    run(ASSIGN, {"app": "flow"})
    turn_off("flow")
    turn_off("whatsapp_inbox")
    with pytest.raises(AppInactive) as caught:
        run(ASSIGN, {"app": "whatsapp_inbox"}, ctx_for(language="es"))
    assert "WhatsApp" in caught.value.message
    run(UNASSIGN, {"app": "flow"})
    assert assigned() == []


@HUB_DB
@pytest.mark.parametrize("operation", [ASSIGN, UNASSIGN])
def test_a_manager_does_not_decide_it(operation):
    with pytest.raises(PermissionDenied):
        run(operation, {"app": "flow"}, ctx_for("hub_manager"))


@HUB_DB
def test_one_business_s_choice_stays_in_it(hub_b):
    run(ASSIGN, {"app": "flow"})
    with use_hub(hub_b):
        assert assigned() == []
