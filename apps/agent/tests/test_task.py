"""A task of the agent, as the app that gives it says it."""

import dataclasses

from apps.agent import tools
from apps.agent.task import Conversation, Task

WORK = Task(app="flow", language="en", instructions="Do it")


def test_one_that_names_no_operation_may_use_them_all_and_one_with_an_empty_list_none():
    assert WORK.operations is None and tools.offered(WORK)
    assert tools.offered(dataclasses.replace(WORK, operations={})) == []


def test_it_travels_as_plain_data_and_comes_back_the_same():
    work = dataclasses.replace(WORK, operations={"task.task.list": {"kind": "query"}}, also={"team": "x"}, cause="flow_run:1")
    assert Task(**dataclasses.asdict(work)) == work


def test_a_conversation_starts_with_no_continuation():
    assert Conversation([]).continuation is None
