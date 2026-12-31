"""The notice to wait of an «Ask me first» step (``waiting``, WORKBOOK FLOW-F38): once a change of the assistant waits for
a person's yes, whoever asked for it is told at once, in the assistant's words, once per change."""

import datetime as dt
import json

import pydantic
import pytest
from django.utils import timezone
from live.context import system_context
from live.errors import InvalidPayload

from apps.flow import document as documents
from apps.flow.models import FlowRun, Flow, Question
from apps.flow.schemas.flows import CreateIn
from apps.task.models import Task
from base.assistant import once
from base.tests.assistant_turns import said, wants

from .conftest import A, CHAT, HUB_DB, make_flow, run
from .test_services_assistant_pinned import document

pytestmark = HUB_DB

BOOK = "customer.customer.create"
TELL = "task.task.create"
FIXED = "Let me check it, I will confirm shortly."


@pytest.fixture(autouse=True)
def no_pauses(monkeypatch):
    monkeypatch.setattr(once, "PAUSES", (0, 0))


def step(**more) -> dict:
    waiting = {"operation": TELL, "params": {"title": FIXED, "description": "input.name"}, "said": "title"}
    return {"id": "s1", "kind": "assistant", "prompt": "Help {{input.name}}", "tools": [BOOK], "waiting": waiting} | more


def asked(worker, gateway, call: dict, grants=(BOOK, TELL), **more) -> FlowRun:
    flow = make_flow(trigger_kind=Flow.Trigger.MANUAL, steps=[step(**more)], grants=list(grants))
    gateway.reply(CHAT, json=wants(BOOK, {"name": "Lucía", **call}))
    gateway.reply(CHAT, json=said("Done"))
    ran = worker.request("flow.flow.run", {"id": str(flow.id), "input": {"name": "Lucía"}})
    worker()
    return FlowRun.objects.get(pk=ran.id)


def told() -> list[tuple[str, str]]:
    return list(Task.objects.order_by("created_at", "id").values_list("title", "description"))


def offered(gateway) -> dict:
    [tool] = [tool for tool in gateway.sent(CHAT)[0].body["tools"] if tool["name"] == BOOK.replace(".", "__")]
    return tool["parameters"]


def used(ran: FlowRun) -> list[tuple[str, bool]]:
    return [(entry["operation"], entry["ok"]) for entry in ran.log if entry["outcome"] == "assistant_used"]


def test_who_waits_is_told_at_once_in_the_assistant_s_words_and_the_change_waits(gateway, worker):
    ran = asked(worker, gateway, {"meanwhile": "Lo consulto y te confirmo **enseguida**."})
    assert told() == [("Lo consulto y te confirmo enseguida.", "Lucía")]
    assert ran.status == FlowRun.Status.ASKING
    assert Question.objects.get().status == Question.Status.PENDING
    assert used(ran) == [(TELL, True)]
    parameters = offered(gateway)
    assert parameters["properties"]["meanwhile"]["type"] == "string"
    assert "meanwhile" in parameters["required"]


@pytest.mark.parametrize("call", [{}, {"meanwhile": "  "}, {"meanwhile": 4}])
def test_without_its_words_the_step_s_own_text_goes(gateway, worker, call):
    asked(worker, gateway, call)
    assert told() == [(FIXED, "Lucía")]


def test_what_it_writes_is_sent_word_for_word_never_filled_in(gateway, worker):
    asked(worker, gateway, {"meanwhile": "Te confirmo, {{input.name}}"})
    assert told()[0][0] == "Te confirmo, {{input.name}}"


def test_the_yes_makes_the_change_without_telling_again(gateway, worker):
    from apps.customer.models import Customer

    asked(worker, gateway, {"meanwhile": "Lo consulto"})
    worker.request("flow.question.answer", {"id": str(Question.objects.get().id), "approve": True})
    worker()
    assert Customer.objects.get().name == "Lucía"
    assert len(told()) == 1


def test_when_it_cannot_be_told_the_change_waits_all_the_same_and_the_history_says_so(gateway, worker):
    ran = asked(worker, gateway, {"meanwhile": "Lo consulto"}, grants=(BOOK,))
    assert told() == []
    assert ran.status == FlowRun.Status.ASKING
    assert used(ran) == [(TELL, False)]


def test_on_its_own_nobody_waits_so_nobody_is_told(gateway, worker):
    asked(worker, gateway, {}, mode="auto")
    assert told() == []
    assert "meanwhile" not in offered(gateway)["properties"]


def test_it_is_a_permission_of_the_automation():
    assert documents.required_grants([step()]) == [BOOK, TELL]


def test_a_notice_this_business_cannot_send_is_refused_by_name():
    with pytest.raises(InvalidPayload) as refused:
        run("flow.flow.create", document(step(waiting={"operation": "sale.order.void", "params": {}, "said": "reason"})))
    assert set(refused.value.fields) == {"steps.0.waiting"}
    with pytest.raises(InvalidPayload) as unknown:
        run("flow.flow.create", document(step(waiting={"operation": "task.task.shout", "params": {}, "said": "title"})))
    assert set(unknown.value.fields) == {"steps.0.waiting"}


def test_a_notice_reads_only_what_earlier_steps_leave():
    waiting = {"operation": TELL, "params": {"title": FIXED, "description": "steps.s9.name"}, "said": "title"}
    with pytest.raises(pydantic.ValidationError):
        CreateIn.model_validate(document(step(waiting=waiting)))


def test_saving_it_keeps_the_notice():
    created = run("flow.flow.create", document(step()))
    assert json.loads(json.dumps(Flow.objects.get(pk=created.id).steps[0]["waiting"])) == step()["waiting"]


# ── No yes came: who was told to wait is not forgotten ───────────────────────────────────────────────

FORGOTTEN = {"operation": "task.task.create", "params": {"title": "Answer {{input.name}}"}}


def unanswered(**more) -> dict:
    return step()["waiting"] | {"unanswered": FORGOTTEN} | more


def close(worker, how: str) -> None:
    if how == "no":
        worker.request("flow.question.answer", {"id": str(Question.objects.get().id), "approve": False})
        return
    past = timezone.now() - dt.timedelta(minutes=1)
    Question.objects.update(expires_at=past)
    FlowRun.objects.update(resume_at=past)
    run("flow.question.expire_due", {}, system_context(A))


@pytest.mark.parametrize("how", ["no", "nobody"])
def test_with_a_no_or_nobody_answering_what_the_step_leaves_for_it_is_done(gateway, worker, how):
    asked(worker, gateway, {"meanwhile": "Lo consulto"}, waiting=unanswered())
    close(worker, how)
    assert [title for title, _ in told()] == ["Lo consulto", "Answer Lucía"]
    ran = FlowRun.objects.get()
    assert ran.status == FlowRun.Status.CANCELLED
    assert ("task.task.create", "done") in [(entry.get("operation"), entry["outcome"]) for entry in ran.log]


def test_whoever_was_not_told_to_wait_is_not_owed_an_answer(gateway, worker):
    waiting = unanswered(operation="customer.customer.create", params={}, said="name")
    asked(worker, gateway, {"meanwhile": " "}, waiting=waiting)  # no name: the notice is refused
    close(worker, "no")
    assert told() == []


def test_with_a_yes_it_is_not_done(gateway, worker):
    asked(worker, gateway, {"meanwhile": "Lo consulto"}, waiting=unanswered())
    worker.request("flow.question.answer", {"id": str(Question.objects.get().id), "approve": True})
    worker()
    assert [title for title, _ in told()] == ["Lo consulto"]


def test_when_it_cannot_be_done_the_no_stands_and_the_history_says_why(gateway, worker):
    broken = {"operation": "task.task.create", "params": {}}
    asked(worker, gateway, {"meanwhile": "Lo consulto"}, waiting=unanswered(unanswered=broken))
    close(worker, "no")
    ran = FlowRun.objects.get()
    assert ran.status == FlowRun.Status.CANCELLED
    [failed] = [entry for entry in ran.log if entry["outcome"] == "failed"]
    assert failed["error"]["code"] == "flow.invalid_params"


def test_it_is_a_permission_and_is_refused_by_name_like_the_notice():
    flag = {"operation": "customer.customer.delete", "params": {}}
    assert documents.required_grants([step(waiting=unanswered(unanswered=flag))]) == [BOOK, TELL, "customer.customer.delete"]
    with pytest.raises(InvalidPayload) as refused:
        run("flow.flow.create", document(step(waiting=unanswered(unanswered={"operation": "task.task.shout"}))))
    assert set(refused.value.fields) == {"steps.0.waiting"}
