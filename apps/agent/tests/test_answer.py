"""The answer the agent hands over with a tool of its own, apart from what it says to itself."""

import pytest

from apps.agent import answer
from apps.agent.gateway import Call


def call(arguments: str, name: str = "answer") -> Call:
    return Call("c1", name, arguments)


def test_the_tool_asks_for_the_text_and_for_what_the_task_wants_beside_it():
    also = {"catalog": "Which part of the menu to send."}
    parameters = answer.tool(also)["parameters"]
    assert parameters["required"] == ["text", "catalog"]
    assert parameters["properties"]["catalog"]["description"] == also["catalog"]
    assert answer.tool({})["parameters"]["required"] == ["text"]


def test_what_it_hands_over_is_the_text_and_only_what_was_asked_for():
    given = answer.handed_over([call('{"text": " Hi ", "approved": "yes", "catalog": 3}')], {"catalog": "x"})
    assert given == answer.Answer("Hi", {"catalog": ""})


@pytest.mark.parametrize("arguments", ['{"text": ', "[]", "{}", '{"text": 4}'])
def test_one_that_does_not_read_is_none(arguments):
    assert answer.handed_over([call(arguments)], {}) is None


def test_the_last_one_that_reads_counts():
    calls = [call('{"text": "first"}'), call('{"text": "second"}'), call("{")]
    assert answer.handed_over(calls, {}) == answer.Answer("second", {})
