"""What an automation can never do with a value written in a step is said when it is saved, not when it runs."""

import pytest
from live.errors import InvalidPayload

from .conftest import HUB_DB, run

pytestmark = HUB_DB


def create_task(**params):
    step = {"id": "s1", "kind": "command", "operation": "task.task.create", "params": {"title": "Call"} | params}
    return {"name": "Chores", "trigger": {"kind": "manual"}, "steps": [step]}


def refusals(document: dict) -> dict[str, str]:
    with pytest.raises(InvalidPayload) as refused:
        run("flow.flow.create", document)
    return refused.value.fields


@pytest.mark.parametrize("written", ["15/01/2027", "tomorrow"])
def test_a_date_no_action_understands_is_refused_beside_its_field(written):
    """hub#4445 (FLOW-F11): «15/01/2027» was saved without a word and stopped every run."""
    assert refusals(create_task(due_date=written)) == {"steps.0.params.due_date": "Enter a valid date."}


@pytest.mark.parametrize("kept", ["2027-01-15", "input.day", "{{input.day}}", ""])
def test_a_date_and_a_datum_of_the_automation_are_saved(kept):
    assert run("flow.flow.create", create_task(due_date=kept)).id


def test_a_date_the_assistant_step_fixes_is_refused_with_its_name():
    step = {
        "id": "s1", "kind": "assistant", "prompt": "Create it", "tools": ["task.task.create"],
        "pinned": {"task.task.create": {"due_date": "15/01/2027"}},
    }
    assert refusals({"name": "Ask", "trigger": {"kind": "manual"}, "steps": [step]}) == {
        "steps.0.pinned": "“Due” of “Create a task”: Enter a valid date."
    }
