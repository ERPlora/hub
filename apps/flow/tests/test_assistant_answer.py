"""What the «Ask the assistant» step leaves for the next steps is only what the assistant hands over with its ``answer``
tool, never what it says to itself around it (FLOW-F38)."""

import json

import pytest

from apps.flow.assistant_answer import ANSWER, given, tool
from apps.flow.models import FlowRun
from apps.task.models import Task

from base.assistant import once
from base.tests.assistant_turns import said, wants

from .conftest import CHAT, HUB_DB, NOON, QUOTA, ctx_for, run
from .test_services_assistant_step import manual, start, step

pytestmark = HUB_DB

THOUGHT = "I cancelled it, but I should not have.\nThis is the WhatsApp to send her:"
FOR_HER = "Hi Ana, your table is cancelled."


def words(text: str) -> dict:
    """A turn that ends in plain words, without the tool."""
    return {"output": [{"type": "message", "content": [{"type": "output_text", "text": text}]}], "continuation": None, "quota": QUOTA}


def with_words(text: str, *turns: dict) -> dict:
    """``turns``' calls in one answer, with ``text`` said before them."""
    calls = [item for turn in turns for item in turn["output"]]
    return {"output": [*words(text)["output"], *calls], "continuation": "token-1", "quota": QUOTA}


@pytest.fixture
def answered(gateway, clock, worker):
    """``answered(*turns)``: the text the step leaves the next one, with the gateway answering ``turns``."""
    clock(NOON)

    def ask(*turns: dict) -> str:
        for turn in turns:
            gateway.reply(CHAT, **(turn if "status" in turn else {"json": turn}))
        left = {"title": "What it left", "description": "{{steps.s1.text}}"}
        start(worker, manual([step(), {"id": "s2", "kind": "command", "operation": "task.task.create", "params": left}]))
        worker()
        return Task.objects.get().description

    return ask


def test_what_the_assistant_says_to_itself_beside_its_answer_goes_nowhere(answered):
    assert answered(with_words(THOUGHT, said(FOR_HER))) == FOR_HER


def test_an_answer_in_plain_words_is_asked_for_again_with_the_tool_alone(answered, gateway):
    assert answered(words(f"{THOUGHT}\n{FOR_HER}"), said(FOR_HER)) == FOR_HER
    _first, again = gateway.sent(CHAT)
    assert again.body["tool_choice"] == ANSWER["name"]
    assert again.body["tools"] == [ANSWER]
    assert again.body["messages"][1] == {"role": "assistant", "content": f"{THOUGHT}\n{FOR_HER}"}


def refusal(status: int, code: str) -> dict:
    return {"status": status, "json": {"error": {"code": code, "message": "x", "retriable": False}}}


@pytest.mark.parametrize(
    ("refused", "code"),
    [
        (refusal(429, "assistant.quota_exceeded"), "flow.assistant_quota_exceeded"),
        (refusal(502, "assistant.provider_unavailable"), "flow.assistant_unavailable"),
        (refusal(503, "assistant.tool_choice_unsupported"), "flow.assistant_refused"),
    ],
)
def test_plain_words_nobody_handed_over_fail_the_step_and_go_nowhere(gateway, clock, worker, refused, code):
    clock(NOON)
    gateway.reply(CHAT, json=words(f"{THOUGHT}\n{FOR_HER}"))
    gateway.reply(CHAT, **refused)
    left = {"title": "What it left", "description": "{{steps.s1.text}}"}
    ran = start(worker, manual([step(), {"id": "s2", "kind": "command", "operation": "task.task.create", "params": left}]))
    worker()
    row = FlowRun.objects.get(pk=ran.id)
    assert (row.status, row.error_code) == (FlowRun.Status.FAILED, code)
    assert not Task.objects.exists()
    assert THOUGHT not in json.dumps(row.log)


def unreadable() -> dict:
    turn = said("x")
    turn["output"][0]["arguments"] = '{"text": '
    return turn


@pytest.mark.parametrize("again", [said(""), unreadable(), words(THOUGHT)])
def test_a_tool_that_comes_back_with_nothing_to_read_says_nothing(answered, again):
    assert answered(words(f"{THOUGHT}\n{FOR_HER}"), again) == ""


def test_saying_nothing_is_not_asked_again(answered, gateway):
    assert answered(words("")) == ""
    assert len(gateway.sent(CHAT)) == 1


def test_an_answer_given_with_a_read_waits_for_what_the_read_brings(answered, gateway):
    early = said("I guess there is nothing")
    text = answered(with_words("", wants("task__task__list", {}), early), said("One task is open"))
    assert text == "One task is open"
    told = {item["tool_call_id"]: item["content"] for item in gateway.sent(CHAT)[1].body["messages"] if item["role"] == "tool"}
    assert json.loads(told["call_answer"])["error"]["code"] == "not_made"


def test_a_quotation_of_the_whole_message_loses_its_marks(answered):
    assert answered(said("> Hi Ana,\n> see you at 21:00")) == "Hi Ana,\nsee you at 21:00"


def test_the_assistant_is_told_that_a_change_with_its_result_had_its_yes(gateway, clock, worker):
    """«Ask me first»: the change comes back made only after the yes, so the assistant never takes it for its mistake."""
    clock(NOON)
    gateway.reply(CHAT, json=wants("task__task__create", {"title": "Call Ana"}))
    gateway.reply(CHAT, json=said("Done"))
    start(worker, manual([step()]))
    worker()
    [waiting] = run("flow.question.list", {}, ctx_for("hub_owner")).rows
    worker.request("flow.question.answer", {"id": str(waiting.id), "approve": True}, ctx_for("hub_owner"))
    worker()
    assert Task.objects.get().title == "Call Ana"
    instructions = gateway.sent(CHAT)[1].body["instructions"]
    assert "comes back with its result, that yes was given and it is done" in instructions
    assert f"`{ANSWER['name']}`" in instructions


ALSO = {"catalog": "Which part of the menu to send.", "for_the_team": "What you do not know."}


@pytest.fixture
def left(gateway, clock, worker):
    """``left(*turns)``: what a step that asks for ``ALSO`` beside its answer leaves the next one."""
    clock(NOON)

    def ask(*turns: dict) -> str:
        for turn in turns:
            gateway.reply(CHAT, json=turn)
        params = {"title": "What it left", "description": "{{steps.s1.text}}|{{steps.s1.catalog}}|{{steps.s1.for_the_team}}"}
        start(worker, manual([step(also=ALSO), {"id": "s2", "kind": "command", "operation": "task.task.create", "params": params}]))
        worker()
        return Task.objects.get().description

    return ask


def test_a_step_that_asks_for_more_beside_its_answer_leaves_it_to_the_next_ones(left, gateway):
    assert left(said(FOR_HER, catalog=" all ")) == f"{FOR_HER}|all|"
    [asked] = gateway.sent(CHAT)
    offered = asked.body["tools"][-1]["parameters"]
    assert {name: offered["properties"][name]["description"] for name in ALSO} == ALSO
    assert offered["required"] == ["text", *ALSO]


def test_what_it_asks_for_beside_its_answer_is_asked_for_again_too_after_plain_words(left, gateway):
    assert left(words(FOR_HER), said(FOR_HER, for_the_team="the terrace")) == f"{FOR_HER}||the terrace"
    assert set(gateway.sent(CHAT)[1].body["tools"][0]["parameters"]["properties"]) == {"text", *ALSO}


def test_what_it_hands_over_that_was_not_asked_for_is_left_out():
    call = {"name": "answer", "arguments": json.dumps({"text": FOR_HER, "approved": "yes", "catalog": 3})}
    answer = once.Answer(text="", calls=[call], continuation=None)
    assert given("a", answer, messages=[], instructions="", asked_with=tool({"catalog": "x"})) == {"text": FOR_HER, "catalog": ""}
