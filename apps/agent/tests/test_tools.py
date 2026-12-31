"""The agent's three tools: describe what there is, read and write, over the operations of the Hub's screens."""

import json

import pytest

from apps.agent import tools
from apps.agent.gateway import Call
from apps.agent.models import Assignment
from apps.agent.task import Task
from apps.task.models import Task as Todo
from base.operations_told import MAX_CHARS
from base.tests.agent_turns import operations_catalog, written_catalog

from .conftest import HUB_DB, A, turn_off, with_replies

__all__ = ["operations_catalog", "written_catalog"]

CREATE = "task.task.create"
LIST = "task.task.list"


@pytest.fixture(autouse=True)
def working(in_business_a, operations_catalog):
    with_replies(1000)
    Assignment.objects.create(app="flow")


def task(*names: str | None) -> Task:
    contracts = {name: {"kind": "command" if name == CREATE else "query", "input": {}} for name in names} if names else None
    return Task(app="flow", language="en", instructions="", operations=contracts)


def did(tool: str, arguments: dict | str, work: Task | None = None) -> dict:
    sent = arguments if isinstance(arguments, str) else json.dumps(arguments)
    return json.loads(tools.done(A, work or task(), Call("c1", tool, sent)))


def code(tool: str, arguments: dict | str, work: Task | None = None) -> str:
    return did(tool, arguments, work)["error"]["code"]


pytestmark = HUB_DB


def test_a_task_offers_the_three_and_one_with_no_operation_none():
    assert [tool["name"] for tool in tools.offered(task())] == ["describe", "read", "write"]
    assert [tool["name"] for tool in tools.offered(task(LIST))] == ["describe", "read", "write"]
    assert tools.offered(Task(app="flow", language="en", instructions="", operations={})) == []


def test_with_nothing_said_it_describes_the_apps_that_are_on():
    turn_off("task")
    index = did("describe", {})["index"]
    assert "customer: " in index and "create!" in index
    assert "\ntask: " not in index


def test_it_describes_the_operations_it_names():
    told = did("describe", {"app": "task", "operations": ["task.create"]})
    assert list(told["operations"]) == [CREATE]
    assert "title" in told["operations"][CREATE]["input"]["properties"]
    assert code("describe", {"app": "nothing"}) == "base.operations_app_missing"


def test_it_reads_the_help_of_an_app():
    assert did("read", {"operation": "base.help.get", "input": {"app": "task"}})["name"] == "Tasks"


def test_it_writes_and_reads_through_the_operations():
    assert did("write", {"operation": CREATE, "input": {"title": "Call Ana"}})["title"] == "Call Ana"
    assert did("read", {"operation": LIST})["rows"][0]["title"] == "Call Ana"


@pytest.mark.parametrize("data", ['{"title": "Call Ana", "tags": ["urgent"]}', {"title": "Call Ana", "tags": '["urgent"]'}])
def test_data_written_as_text_is_the_data_it_writes(data):
    did("write", {"operation": CREATE, "input": data})
    assert Todo.objects.get().tags == ["urgent"]


@pytest.mark.parametrize(
    ("tool", "arguments", "expected"),
    [
        ("write", {"operation": "sale.sale.complete", "input": {}}, "agent.prohibited"),
        ("write", {"operation": CREATE, "input": {}}, "invalid_payload"),
        ("read", {"operation": "task.task.invented"}, "agent.operation_unknown"),
        ("read", {"operation": CREATE, "input": {"title": "x"}}, "agent.wrong_tool"),
        ("write", {"operation": LIST}, "agent.wrong_tool"),
        ("read", "[", "invalid_payload"),
        ("read", {"operation": LIST, "input": 3}, "invalid_payload"),
        ("write", {}, "invalid_payload"),
        ("describe", {"app": 3}, "invalid_payload"),
        ("describe", {"app": "task", "operations": "task.create"}, "invalid_payload"),
        ("answer", {"text": "x"}, "not_made"),
        ("web_search", {}, "not_available"),
    ],
)
def test_what_cannot_be_done_goes_back_as_its_result(tool, arguments, expected):
    assert code(tool, arguments) == expected
    assert not Todo.objects.exists()


# ── A task with operations of its own ────────────────────────────────────────────────────────────────────────────────


def test_a_task_does_only_what_it_was_given():
    assert code("write", {"operation": CREATE, "input": {"title": "x"}}, task(LIST)) == "not_available"
    assert did("read", {"operation": LIST}, task(LIST))["rows"] == []


def test_a_task_describes_only_its_own_as_they_were_given():
    given = task(LIST, CREATE)
    assert did("describe", {}, given)["operations"] == given.operations
    assert list(did("describe", {"app": "task", "operations": ["create!"]}, given)["operations"]) == [CREATE]
    assert did("describe", {"app": "sale"}, given) == {"operations": {}, "choose_from": [LIST, CREATE]}


def test_a_task_with_too_much_to_tell_at_once_says_which_to_choose_from():
    long = {name: {"kind": "query", "description": "x" * MAX_CHARS} for name in (LIST, "task.task.detail")}
    given = Task(app="flow", language="en", instructions="", operations=long)
    assert did("describe", {}, given) == {"operations": {}, "choose_from": [LIST, "task.task.detail"]}
    assert list(did("describe", {"operations": ["list"]}, given)["operations"]) == [LIST]
