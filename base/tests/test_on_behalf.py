"""Whether what runs was asked of the Hub's assistant: a write that says who wrote it tells the person's own words from
the assistant's."""

import json

import pytest
from live.assistant import ToolOutcome

from base.assistant import on_behalf, tools


def test_nothing_runs_through_the_assistant_by_itself():
    assert on_behalf.of_a_person() is False


def test_what_runs_inside_is_the_assistant_s_and_nothing_after_it():
    with pytest.raises(RuntimeError), on_behalf.running():
        assert on_behalf.of_a_person() is True
        raise RuntimeError
    assert on_behalf.of_a_person() is False


def test_every_tool_of_the_assistant_runs_on_a_person_s_behalf(monkeypatch):
    heard = []

    def run_tool(ctx, op, arguments, *, words):
        heard.append(on_behalf.of_a_person())
        return ToolOutcome("ok", "", json.dumps({}))

    monkeypatch.setattr(tools.shared, "run_tool", run_tool)
    monkeypatch.setattr(tools, "business_currency", lambda scope: "EUR")
    monkeypatch.setattr(tools, "business_zone", lambda: None)
    monkeypatch.setattr(tools.read_pages, "in_words", lambda op: op)

    class Op:
        kind = "command"

    class Ctx:
        scope = None
        language = "en"

    tools.run(Ctx(), Op(), "{}")
    assert heard == [True]
