"""How the agent calls an operation: in the name of an app it is assigned to, as itself and never what is forbidden."""

import json

import pytest
from live.context import OperationContext
from live.errors import AppInactive, InvalidPayload, NotFound, OperationError, PermissionDenied
from live.models import OutboxEvent

from apps.agent import acting
from apps.agent.task import Task
from base.actors import AGENT
from base.sensitive import DATA_PERMISSIONS
from control.models.hubs import Hub

from .conftest import HUB_DB, A, run, turn_off, with_replies

TASK = "task.task.create"


@pytest.fixture
def assigned(in_business_a):
    with_replies(1000)


def refused(kind=OperationError, *, app="flow", name=TASK, language="en"):
    with pytest.raises(kind) as caught:
        acting.context_for(A, app, name, language=language)
    return caught.value


@HUB_DB
def test_it_acts_as_itself_with_what_that_operation_needs_and_no_more(assigned):
    ctx = acting.context_for(A, "flow", TASK, language="es")
    assert isinstance(ctx, OperationContext)
    assert (ctx.scope, ctx.actor, ctx.language) == (A, AGENT, "es")
    assert {"task.add", "task.view", "task.view_all"} | DATA_PERMISSIONS <= ctx.permissions
    assert [name for name in ctx.permissions - DATA_PERMISSIONS if ".view" not in name] == ["task.add"]


@HUB_DB
def test_it_reads_what_the_apps_behind_the_operation_s_keep(assigned):
    ctx = acting.context_for(A, "flow", "sales_order.order.create", language="en")
    assert {"sales_order.manage", "customer.view", "inventory.view_product", "tax.view"} <= ctx.permissions
    assert "customer.manage" not in ctx.permissions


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
def test_it_does_nothing_for_an_app_it_was_removed_from_nor_for_one_that_gives_it_no_work(assigned):
    assert refused(PermissionDenied, app="task").code == "agent.not_assigned"
    run("agent.assignment.unassign", {"app": "whatsapp_inbox"})
    error = refused(PermissionDenied, app="whatsapp_inbox")
    assert error.code == "agent.not_assigned"
    assert "WhatsApp inbox" in error.message


@HUB_DB
def test_without_replies_in_the_plan_it_does_nothing(assigned):
    with_replies(0)
    error = refused()
    assert (error.status, error.code) == (402, "agent.not_in_plan")


@HUB_DB
def test_it_works_for_an_app_while_the_plan_has_it_and_nobody_removed_it(assigned):
    assert acting.works_in(A, "flow")
    assert not acting.works_in(A, "customer")  # gives it no work
    with_replies(0)
    assert not acting.works_in(A, "flow")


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
@pytest.mark.parametrize("name", ["task.task.release_member", "invoice.invoice.totals", "task.task.invented"])
def test_an_operation_no_route_serves_or_that_does_not_exist_is_not_there_for_it(assigned, name):
    assert refused(NotFound, name=name).code == "agent.operation_unknown"


# ── For the model: what an operation did, told as the screens write it ──────────────────────────────────────────────


RUN = "flow_run:0199f6a0-6b1f-7c3e-9a51-3f1b2c4d5e6f"


def told(name: str, arguments: str, **more) -> tuple[str, dict]:
    outcome = acting.run(A, Task(app="flow", language="en", instructions="", **more), name, arguments)
    return outcome.outcome, json.loads(outcome.content)


@HUB_DB
def test_what_started_it_is_said_by_the_event_while_the_record_says_the_agent(assigned):
    from apps.pricing.models import PriceList

    outcome, made = told("pricing.price_list.create", '{"code": "TERRACE", "name": "Terrace"}', cause=RUN)
    assert (outcome, made.get("name")) == ("ok", "Terrace")
    assert OutboxEvent.objects.get(name="pricing.price_list.created").actor == RUN
    assert PriceList.objects.get().created_by == AGENT


@HUB_DB
@pytest.mark.parametrize(
    ("name", "arguments", "code"),
    [
        ("sale.sale.complete", "{}", "agent.prohibited"),
        ("task.task.invented", "{}", "agent.operation_unknown"),
        (TASK, "{}", "invalid_payload"),
        (TASK, "[", "invalid_payload"),
    ],
)
def test_a_refusal_is_what_the_model_hears_and_breaks_nothing(assigned, name, arguments, code):
    outcome, said = told(name, arguments)
    assert outcome in ("refused", "error")
    assert said["error"]["code"] == code
    assert said["error"]["message"]


@HUB_DB
def test_an_amount_reaches_it_as_the_screens_write_it(assigned):
    from apps.service.tests.conftest import make_service

    make_service(name="Haircut", price=1500)
    outcome, services = told("service.service.list", "{}")
    assert outcome == "ok"
    assert services["rows"][0]["price"] == "€15.00"


@pytest.mark.parametrize(
    ("name", "may"),
    [(TASK, True), ("sale.sale.complete", False), ("task.task.release_member", False), ("task.task.invented", False)],
)
def test_what_it_could_be_handed_is_what_has_a_route_and_is_not_forbidden(name, may):
    assert acting.can(name) is may
