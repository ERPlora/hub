"""What a person does on a screen, the assistant does too: an operation with a route or a live query is one of its tools,
or it says with ``ai=Hidden(reason=…)`` which of the closed list of reasons (``live.hidden.REASONS``) keeps it out.

``assistant_hidden_known.json`` lists, by app, the ones still hidden in the old ways, with no reason of the list. It
only shrinks (``tests/test_guardrails_assistant_hidden.py``): an operation that opens or says its reason leaves it, and
the file goes with the last one.
"""

import dataclasses
import json
from pathlib import Path

import pytest
from live.operations import AI, INTERNAL, Hidden, Operation, get, registry
from live.screens import on_screen

from base import assistant

KNOWN_FILE = Path(__file__).with_name("assistant_hidden_known.json")
KNOWN: dict[str, list[str]] = json.loads(KNOWN_FILE.read_text())
A_TOOL = "demo.item.create"


def is_hidden_without_a_reason(op: Operation) -> bool:
    return on_screen(op.name) and not assistant.tools.is_tool(op) and not isinstance(op.ai_spec(), Hidden)


def hidden_without_a_reason() -> dict[str, list[str]]:
    """The operations of a screen that are no tool and do not say why, by app."""
    found: dict[str, list[str]] = {}
    for name, op in sorted(registry.items()):
        if is_hidden_without_a_reason(op):
            found.setdefault(op.app_label, []).append(name)
    return found


def names(by_app: dict[str, list[str]]) -> set[str]:
    return {name for app in by_app.values() for name in app}


def test_what_a_screen_does_the_assistant_does_or_says_why_not():
    unexplained = sorted(names(hidden_without_a_reason()) - names(KNOWN))
    assert not unexplained, (
        "A person does these on a screen and the assistant does not. Take their ai= off (their docstring tells the model"
        " what they do) or say why with ai=Hidden(reason=…):\n" + "\n".join(unexplained)
    )


def test_what_is_no_longer_hidden_leaves_the_list():
    settled = sorted(names(KNOWN) - names(hidden_without_a_reason()))
    assert not settled, f"Take these off {KNOWN_FILE.name}:\n" + "\n".join(settled)


@pytest.mark.parametrize(
    "ai", [INTERNAL, {"description": "Not an assistant tool: the screen's."}, {"description": "System only: a task."}]
)
def test_a_tool_someone_hides_without_a_reason_is_found(monkeypatch, ai):
    assert A_TOOL not in names(hidden_without_a_reason())
    monkeypatch.setitem(registry, A_TOOL, dataclasses.replace(get(A_TOOL), ai=ai))
    assert A_TOOL in names(hidden_without_a_reason())


def test_one_no_person_may_be_given_is_found_too(monkeypatch):
    """Without ``ai=`` a permission no app declares hides it just the same, and nobody would know."""
    monkeypatch.setitem(registry, A_TOOL, dataclasses.replace(get(A_TOOL), ai=None, permission="demo.nobody"))
    assert A_TOOL in names(hidden_without_a_reason())


def test_one_hidden_for_a_reason_is_not_a_tool_nor_a_fault(monkeypatch):
    hidden = dataclasses.replace(get(A_TOOL), ai=Hidden(reason="secret"))
    monkeypatch.setitem(registry, A_TOOL, hidden)
    assert not assistant.tools.is_tool(hidden)
    assert A_TOOL not in names(hidden_without_a_reason())


def test_one_that_says_nothing_is_a_tool():
    opened = dataclasses.replace(get(A_TOOL), ai=None)
    assert assistant.tools.is_tool(opened)
    assert isinstance(opened.ai_spec(), AI)
