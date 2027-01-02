"""A task of the agent from its first turn to its answer, with erplora.com's door on 127.0.0.1."""

import pytest
from live.models import OutboxEvent

from apps.agent import gateway as doors
from apps.agent import turn
from apps.agent.task import Conversation, Task
from apps.task.models import Task as Todo
from base import outbound
from base.actors import AGENT
from base.tests.agent_turns import (
    TURN, calls_tool, no_agent_pauses, results, said, together, wants, words,
)
from base.tests.fake_gateway import gateway
from control.models.hubs import Hub

from .conftest import HUB_DB, A, in_business_a, run, turn_off, with_replies

__all__ = ["gateway", "in_business_a", "no_agent_pauses"]

pytestmark = [HUB_DB, pytest.mark.usefixtures("no_agent_pauses")]

ASKED = [{"role": "user", "content": "Leave a task to call Ana"}]
OPERATIONS = {
    "task.task.create": {"kind": "command", "input": {"properties": {"title": {"type": "string"}}}},
    "task.task.list": {"kind": "query", "input": {}},
    "sale.sale.complete": {"kind": "command", "input": {}},
}
WORK = Task(app="flow", language="en", instructions="Do what is asked.", operations=OPERATIONS)


@pytest.fixture(autouse=True)
def working(in_business_a):
    with_replies(1000)


def worked(task: Task = WORK, **more):
    return turn.run(A, task, Conversation(ASKED), **more)


def failure(task: Task = WORK) -> str:
    with pytest.raises(turn.Failed) as caught:
        worked(task)
    return caught.value.code


def test_it_looks_up_reads_writes_hears_a_no_and_answers(gateway):
    gateway.reply(TURN, json=calls_tool("describe", {"app": "task", "operations": ["task.create"]}))
    gateway.reply(TURN, json=together(
        wants("task.task.list", {}, call_id="call_2"), wants("sale.sale.complete", {}, call_id="call_3"), text="Let me see",
    ))
    gateway.reply(TURN, json=wants("task.task.create", {"title": "Call Ana"}, call_id="call_4", token="token-2"))
    gateway.reply(TURN, json=said("Done: I left the task"))

    assert worked().text == "Done: I left the task"

    assert Todo.objects.get().title == "Call Ana"
    assert OutboxEvent.objects.get(name="task.task.created").actor == AGENT
    first, second, third, fourth = gateway.sent(TURN)
    assert [tool["name"] for tool in first.body["tools"]] == ["describe", "read", "write", "answer"]
    assert first.body["messages"] == ASKED and "continuation" not in first.body
    assert results(second)["call_1"]["operations"] == {"task.task.create": OPERATIONS["task.task.create"]}
    assert third.body["messages"][-3]["content"] == "Let me see"
    assert [call["function"]["name"] for call in third.body["messages"][-3]["tool_calls"]] == ["read", "write"]
    assert results(third)["call_2"]["rows"] == []
    assert results(third)["call_3"]["error"]["code"] == "agent.prohibited"
    assert results(fourth)["call_4"]["title"] == "Call Ana"
    # Each turn that brings back what its tools gave takes no other reply.
    assert [seen.body.get("continuation") for seen in (second, third, fourth)] == ["token-1", "token-1", "token-2"]


def test_the_events_of_a_task_say_what_started_it(gateway):
    gateway.reply(TURN, json=wants("task.task.create", {"title": "Call Ana"}))
    gateway.reply(TURN, json=said("Done"))
    worked(Task(app="flow", language="en", instructions="", operations=OPERATIONS, cause="flow_run:1"))
    assert OutboxEvent.objects.get(name="task.task.created").actor == "flow_run:1"


def test_what_it_says_beside_its_answer_goes_nowhere(gateway):
    gateway.reply(TURN, json=together(said("For her", catalog="all"), text="I doubt it"))
    answer = worked(Task(app="flow", language="en", instructions="", also={"catalog": "Which part."}))
    assert (answer.text, answer.also) == ("For her", {"catalog": "all"})


def test_an_answer_in_plain_words_is_asked_for_again_with_the_tool_alone(gateway):
    gateway.reply(TURN, json=words("Here it is"))
    gateway.reply(TURN, json=said("Here it is"))
    assert worked().text == "Here it is"
    again = gateway.sent(TURN)[1].body
    assert [tool["name"] for tool in again["tools"]] == ["answer"]
    assert [message["content"] for message in again["messages"][1:]] == ["Here it is", turn.answers.AGAIN]


@pytest.mark.parametrize("again", [words("Still no tool"), calls_tool("answer", "{"), wants("task.task.list", {})])
def test_with_no_answer_handed_over_the_task_fails_and_says_nothing(gateway, again):
    gateway.reply(TURN, json=words("Here it is"))
    gateway.reply(TURN, json=again)
    assert failure() == "agent.no_answer"


def test_saying_nothing_at_all_is_an_empty_answer(gateway):
    gateway.reply(TURN, json=words(""))
    assert worked().text == ""


def test_an_answer_given_with_a_read_waits_for_what_the_read_brings(gateway):
    gateway.reply(TURN, json=together(wants("task.task.list", {}), said("I guess none")))
    gateway.reply(TURN, json=said("None"))
    assert worked().text == "None"
    assert results(gateway.sent(TURN)[1])["call_answer"]["error"]["code"] == "not_made"


def test_a_model_that_never_ends_is_stopped(gateway):
    for number in range(turn.MAX_ROUNDS + 1):
        gateway.reply(TURN, json=wants("task.task.list", {}, call_id=f"call_{number}"))
    assert failure() == "agent.too_many_rounds"
    assert len(gateway.sent(TURN)) == turn.MAX_ROUNDS


def test_a_spent_month_runs_nothing_and_says_so(gateway):
    gateway.reply(TURN, status=429, json={"error": {"code": "agent.quota_exceeded", "message": "x", "retriable": False}})
    assert failure() == "agent.quota_exceeded"
    assert len(gateway.sent(TURN)) == 1


@pytest.mark.parametrize(
    ("without", "code"),
    [
        (lambda: with_replies(0), "agent.not_in_plan"),
        (lambda: Hub.objects.filter(slug=A.key).update(is_demo=True), "agent.not_in_plan"),
        (lambda: run("agent.assignment.unassign", {"app": "flow"}), "agent.not_assigned"),
        (lambda: turn_off("agent"), "app_inactive"),
    ],
    ids=["plan", "demo", "not assigned", "off"],
)
def test_a_business_without_the_agent_there_asks_nothing(gateway, without, code):
    without()
    assert failure() == code
    assert gateway.sent(TURN) == []


def test_whoever_gives_the_task_may_do_its_calls_itself_and_leave_it_for_later(gateway):
    gateway.reply(TURN, json=wants("task.task.create", {"title": "Call Ana"}))
    heard = []

    def later(conversation, said):
        heard.extend((conversation.messages, [call.name for call in said.calls]))

    assert worked(work=later) is None
    assert heard == [ASKED, ["write"]]
    assert not Todo.objects.exists()


def test_each_turn_waits_for_the_model_with_no_connection_held(gateway, monkeypatch):
    order = []
    real = doors.turn
    monkeypatch.setattr(outbound, "release", lambda: order.append("release"))
    monkeypatch.setattr(doors, "turn", lambda *args, **more: order.append("turn") or real(*args, **more))
    gateway.reply(TURN, json=wants("task.task.list", {}))
    gateway.reply(TURN, json=words("Here it is"))
    gateway.reply(TURN, json=said("Here it is"))
    worked()
    assert order == ["release", "turn"] * 3


def test_the_agent_s_work_waits_in_a_share_of_the_threads(settings, monkeypatch):
    settings.AGENT_THREADS = 3
    asked = []
    monkeypatch.setattr(outbound, "after_commit", lambda fn, *args, lane: asked.append((fn, args, lane)))
    turn.after_commit(print, "x")
    assert asked == [(print, ("x",), outbound.Lane("agent", 3))]


@pytest.mark.parametrize("level", ["normal", "deep"])
def test_every_turn_says_how_much_to_think(gateway, level):
    run("agent.settings.update", {"level": level})
    gateway.reply(TURN, json=wants("task.task.list", {}))
    gateway.reply(TURN, json=said("Nothing to do"))
    worked()
    assert [seen.body["level"] for seen in gateway.sent(TURN)] == [level, level]


def test_a_deep_answer_that_does_not_fit_is_never_asked_for_as_a_normal_one(gateway):
    run("agent.settings.update", {"level": "deep"})
    gateway.reply(TURN, status=429, json={"error": {"code": "agent.quota_exceeded", "retriable": False, "used": 999, "limit": 1000}})
    assert failure() == "agent.quota_exceeded"
    assert [seen.body["level"] for seen in gateway.sent(TURN)] == ["deep"]
