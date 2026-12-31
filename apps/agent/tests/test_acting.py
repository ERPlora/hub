"""How the agent calls an operation: in the name of an app it is assigned to, as itself and never what is forbidden."""

import pytest
from live.context import OperationContext
from live.errors import AppInactive, InvalidPayload, NotFound, OperationError, PermissionDenied
from live.models import OutboxEvent

from apps.agent import acting
from apps.agent.models import Assignment
from base.actors import AGENT
from base.sensitive import DATA_PERMISSIONS
from control.models.hubs import Hub

from .conftest import HUB_DB, A, turn_off, with_replies

TASK = "task.task.create"


@pytest.fixture
def assigned(in_business_a):
    with_replies(1000)
    Assignment.objects.create(app="flow")


def refused(kind=OperationError, *, app="flow", name=TASK, language="en"):
    with pytest.raises(kind) as caught:
        acting.context_for(A, app, name, language=language)
    return caught.value


@HUB_DB
def test_it_acts_as_itself_with_what_that_operation_needs_and_no_more(assigned):
    ctx = acting.context_for(A, "flow", TASK, language="es")
    assert isinstance(ctx, OperationContext)
    assert (ctx.scope, ctx.actor, ctx.language) == (A, AGENT, "es")
    assert ctx.permissions == {"task.add", "task.view", "task.view_all"} | DATA_PERMISSIONS


@HUB_DB
def test_what_it_does_is_recorded_as_done_by_the_agent(assigned):
    made = acting.call(A, "flow", TASK, {"title": "Call the supplier"}, language="en")
    assert made.title == "Call the supplier"
    assert OutboxEvent.objects.get(name="task.task.created").actor == AGENT


@HUB_DB
def test_its_data_is_validated_as_a_route_would(assigned):
    with pytest.raises(InvalidPayload) as caught:
        acting.call(A, "flow", TASK, {}, language="en")
    assert "title" in caught.value.fields


@HUB_DB
@pytest.mark.parametrize("name", ["sale.sale.complete", "verifactu.record.create", "customer.health.detail"])
def test_what_is_forbidden_is_refused_wherever_it_works(assigned, name):
    error = refused(PermissionDenied, name=name)
    assert error.code == "agent.prohibited"


@HUB_DB
def test_the_refusal_says_why_in_the_caller_s_language(assigned):
    assert "money" in refused(name="sale.sale.complete").message
    assert "dinero" in refused(name="sale.sale.complete", language="es").message


@HUB_DB
def test_it_does_nothing_for_an_app_it_is_not_assigned_to(assigned):
    error = refused(PermissionDenied, app="whatsapp_inbox")
    assert error.code == "agent.not_assigned"
    assert "WhatsApp inbox" in error.message


@HUB_DB
def test_without_replies_in_the_plan_it_does_nothing(assigned):
    with_replies(0)
    error = refused()
    assert (error.status, error.code) == (402, "agent.not_in_plan")


@HUB_DB
def test_a_demo_has_no_agent(assigned):
    Hub.objects.filter(slug=A.key).update(is_demo=True)
    assert refused().code == "agent.not_in_plan"


@HUB_DB
@pytest.mark.parametrize("off", ["agent", "flow"])
def test_with_the_agent_or_the_app_turned_off_it_does_nothing(assigned, off):
    turn_off(off)
    refused(AppInactive)


@HUB_DB
def test_the_operation_of_an_app_that_is_off_is_refused_as_to_anyone(assigned):
    turn_off("task")
    with pytest.raises(AppInactive):
        acting.call(A, "flow", TASK, {"title": "x"}, language="en")


@HUB_DB
@pytest.mark.parametrize("name", ["task.task.release_member", "task.task.invented"])
def test_an_operation_no_screen_calls_or_that_does_not_exist_is_not_there_for_it(assigned, name):
    assert refused(NotFound, name=name).code == "agent.operation_unknown"
