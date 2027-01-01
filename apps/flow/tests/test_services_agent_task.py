"""The «Ask the agent» step is the agent's work (WORKBOOK FLOW-F38, F39): without the agent it does not run and the
history says why; what it does is signed by the agent and still belongs to the run, so an automation never starts itself."""

import pytest
from live.errors import OperationError
from live.models import OutboxEvent

from apps.flow.apps import RUN_ACTOR
from apps.flow.models import Flow, FlowRun, Question
from apps.pricing.models import PriceList
from apps.task.models import Task
from base import activation, operations_told
from base.actors import AGENT
from base.models.activation import AppActivation
from base.tests.agent_turns import calls_tool, offered, put_to_work, results, said, wants
from control.models.hubs import Hub

from .conftest import A, CHAT, HUB_DB, ctx_for, make_flow, run
from .test_services_assistant_step import manual, start, step

pytestmark = [HUB_DB, pytest.mark.usefixtures("no_pauses")]

LIST = "pricing.price_list.create"


def ended(worker, flow: Flow) -> FlowRun:
    ran = start(worker, flow)
    worker()
    return FlowRun.objects.get(pk=ran.id)


def reason(flow: Flow, language: str) -> str:
    [row] = run("flow.run.list", {"flow_id": str(flow.id)}, ctx_for(language=language)).rows
    return row.error_message


def turn_off_the_agent() -> None:
    AppActivation.objects.update_or_create(host=A.key, app="agent", defaults={"state": "off", "chosen": False})
    activation.forget(A.key)


WITHOUT = {
    "plan": (lambda hub: put_to_work(hub, replies=0), "flow.agent_not_in_plan", "Sube de plan"),
    "demo": (lambda hub: Hub.objects.filter(pk=hub.pk).update(is_demo=True), "flow.agent_not_in_plan", "una demo no tiene agente"),
    "not assigned": (lambda hub: run("agent.assignment.unassign", {"app": "flow"}, ctx_for("hub_owner")), "flow.agent_not_assigned", "no está asignado a Automatizaciones"),
    "off": (lambda hub: turn_off_the_agent(), "flow.agent_off", "está apagada"),
}


@pytest.mark.parametrize("case", WITHOUT)
def test_without_the_agent_the_step_does_not_run_and_the_history_says_why(gateway, worker, in_business_a, case):
    without, code, spanish = WITHOUT[case]
    without(in_business_a)
    flow = manual([step()])
    failed = ended(worker, flow)
    assert (failed.status, failed.error_code) == (FlowRun.Status.FAILED, code)
    assert gateway.sent(CHAT) == []
    assert spanish in reason(flow, "es")
    assert reason(flow, "en") != reason(flow, "es")


def test_only_the_plan_is_told_to_be_upgraded(gateway, worker, in_business_a):
    Hub.objects.filter(pk=in_business_a.pk).update(is_demo=True)
    flow = manual([step()])
    ended(worker, flow)
    assert "plan" not in reason(flow, "en").lower()


def test_what_it_does_is_signed_by_the_agent_and_its_event_says_the_run(gateway, worker):
    gateway.reply(CHAT, json=wants(LIST, {"code": "TERRACE", "name": "Terrace"}))
    gateway.reply(CHAT, json=said("Done"))
    ran = ended(worker, manual([step(mode="auto", tools=[LIST])], grants=[LIST]))
    assert PriceList.objects.get().created_by == AGENT
    assert OutboxEvent.objects.get(name="pricing.price_list.created").actor == f"{RUN_ACTOR}{ran.id}"


def test_an_automation_whose_agent_does_what_starts_it_does_not_start_itself(gateway, worker):
    flow = make_flow(
        trigger_event="task.task.created", steps=[step(mode="auto", prompt="Go on")], grants=["task.task.create"]
    )
    gateway.reply(CHAT, json=wants("task.task.create", {"title": "Second"}))
    gateway.reply(CHAT, json=said("Done"))
    worker.request("task.task.create", {"title": "First"}, ctx_for("hub_owner"))
    for _tick in range(4):
        worker()
    first, looped = FlowRun.objects.filter(flow=flow).order_by("started_at", "id")
    assert first.status == FlowRun.Status.SUCCEEDED
    assert (looped.status, looped.error_code) == (FlowRun.Status.FAILED, "flow.loop_stopped")
    assert sorted(Task.objects.values_list("title", flat=True)) == ["First", "Second"]
    assert len(gateway.sent(CHAT)) == 2


def test_the_yes_of_a_person_starts_no_loop_either(gateway, worker):
    flow = make_flow(trigger_event="task.task.created", steps=[step(prompt="Go on")], grants=["task.task.create"])
    gateway.reply(CHAT, json=wants("task.task.create", {"title": "Second"}))
    gateway.reply(CHAT, json=said("Done"))
    worker.request("task.task.create", {"title": "First"}, ctx_for("hub_owner"))
    worker()
    worker()
    question = Question.objects.get()
    worker.request("flow.question.answer", {"id": str(question.id), "approve": True}, ctx_for("hub_owner"))
    for _tick in range(3):
        worker()
    codes = FlowRun.objects.filter(flow=flow).order_by("started_at", "id").values_list("status", "error_code")
    assert list(codes) == [("succeeded", ""), ("failed", "flow.loop_stopped")]


def test_what_the_agent_never_does_is_not_offered_even_if_it_was_granted(gateway, worker):
    never = "invoice.invoice.mark_paid"
    gateway.reply(CHAT, json=wants(never, {}))
    gateway.reply(CHAT, json=said("I cannot"))
    assert ended(worker, manual([step(mode="auto", tools=[never, "task.task.list"])], grants=[never, "task.task.list"])).error_code == ""
    first, second = gateway.sent(CHAT)
    assert offered(first) == ["task.task.list"]
    assert results(second)["call_1"]["error"]["code"] == "not_available"


def test_it_may_ask_again_what_an_operation_of_the_step_takes_without_what_the_step_fixes(gateway, worker):
    gateway.reply(CHAT, json=calls_tool("describe", {"operations": ["task.task.create"]}))
    gateway.reply(CHAT, json=said("Nothing to do"))
    ended(worker, manual([step(pinned={"task.task.create": {"title": "Fixed"}})]))
    [told] = results(gateway.sent(CHAT)[1])["call_1"]["operations"].values()
    assert "tags" in told["input"]["properties"]
    assert "title" not in told["input"]["properties"]


def test_without_the_catalogue_of_operations_the_step_stops_with_its_reason(gateway, worker, monkeypatch):
    def missing() -> None:
        raise OperationError("The log says why.", code="base.operations_catalog_missing", status=503)

    monkeypatch.setattr(operations_told, "current", missing)
    failed = ended(worker, manual([step()]))
    assert failed.error_code == "flow.assistant_unavailable"
    assert failed.log[-1]["error"]["technical"] == "base.operations_catalog_missing"


def test_the_editor_offers_the_step_what_the_agent_may_run():
    actions = {action.name: action.assistant for action in run("flow.catalog.read", {"apps": ["task", "invoice"]}).actions}
    assert actions["task.task.create"] is True
    assert actions["invoice.invoice.mark_paid"] is False
