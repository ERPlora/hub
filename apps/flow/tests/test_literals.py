"""What an automation can never do with a value written in a step is said when it is saved, not when it runs."""

import pytest
from live.errors import InvalidPayload
from live.operations import registry

from apps.flow import document
from apps.flow.queries.catalog import action_fields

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


def test_a_day_its_action_takes_another_way_is_saved():
    """A birthday without its year (`--05-12`) is no date, and «Create a customer» takes it as it is."""
    step = {"id": "s1", "kind": "command", "operation": "customer.customer.create", "params": {"name": "Ana", "birthday": "--05-12"}}
    assert run("flow.flow.create", {"name": "Birthdays", "trigger": {"kind": "manual"}, "steps": [step]}).id
    step["params"]["birthday"] = "12/05"
    assert refusals({"name": "Birthdays", "trigger": {"kind": "manual"}, "steps": [step]}) == {
        "steps.0.params.birthday": "Enter a valid date."
    }


def test_a_date_the_assistant_step_fixes_is_refused_with_its_name():
    step = {
        "id": "s1", "kind": "assistant", "prompt": "Create it", "tools": ["task.task.create"],
        "pinned": {"task.task.create": {"due_date": "15/01/2027"}},
    }
    assert refusals({"name": "Ask", "trigger": {"kind": "manual"}, "steps": [step]}) == {
        "steps.0.pinned": "“Due” of “Create a task”: Enter a valid date."
    }


LIST = "Add its values one by one."
ONLY_DATA = "Only a piece of data of the automation fits here."


def item_of(name: str, datum: str) -> dict | None:
    return next(field["item"] for field in action_fields(registry[name]) if field["name"] == datum)


def test_the_catalog_says_what_each_value_of_a_list_is():
    """hub#4475 (FLOW-F11): what the editor fills one by one, and what it cannot offer to type."""
    text = {"type": "string", "choices": [], "words": None, "by_id": None}
    assert item_of("task.task.create", "tags") == text
    assert item_of("task.task.create", "title") is None
    assert item_of("appointment.appointment.create", "services") == text | {
        "type": "object", "words": "service", "by_id": "service_id",
    }
    assert item_of("invoice.quote.create", "lines") == text | {"type": "object"}
    assert "gluten" in item_of("inventory.product.create", "allergens")["choices"]


@pytest.mark.parametrize("written", ["fiscal", "urgent, fiscal", '["fiscal"]', "{{input.tag}}"])
def test_a_text_for_a_list_is_refused_beside_its_field(written):
    assert refusals(create_task(tags=written)) == {"steps.0.params.tags": LIST}


@pytest.mark.parametrize("kept", [["urgent", "fiscal"], ["input.tag"], "steps.s0.tags", [], ""])
def test_a_list_and_a_datum_of_the_automation_are_saved(kept):
    document_ = create_task(tags=kept)
    document_["steps"].insert(0, {"id": "s0", "kind": "query", "operation": "task.task.list", "params": {}})
    assert run("flow.flow.create", document_).id


def step_refusals(name: str, **params) -> dict[str, str]:
    step = {"id": "s1", "kind": "command", "operation": name, "params": params}
    return refusals({"name": "Rows", "trigger": {"kind": "manual"}, "steps": [step]})


def test_rows_of_data_are_never_a_text():
    assert step_refusals("invoice.quote.create", lines="Cut 20") == {"steps.0.params.lines": ONLY_DATA}
    assert step_refusals("appointment.blocked_time.create", repeat="weekly") == {"steps.0.params.repeat": ONLY_DATA}
    assert step_refusals("invoice.quote.create", lines=["Cut"]) == {"steps.0.params.lines": "Enter a valid value."}
    assert step_refusals("appointment.appointment.bulk_create", starts=["15/01/2027"]) == {
        "steps.0.params.starts": "Enter a valid date/time."
    }


def test_the_values_of_a_datum_that_is_a_list_go_one_by_one_and_an_empty_one_is_left_out():
    data = {"input": {"tags": ["vip", "new"], "tag": "spa", "none": None}}
    assert document.resolve(["input.tags", "input.tag", "input.none", "fixed"], data) == ["vip", "new", "spa", "fixed"]


def test_a_fixed_list_without_values_is_empty():
    step = {
        "id": "s1", "kind": "assistant", "prompt": "Create it", "tools": ["task.task.create"],
        "pinned": {"task.task.create": {"tags": []}},
    }
    assert refusals({"name": "Ask", "trigger": {"kind": "manual"}, "steps": [step]}) == {
        "steps.0.pinned": "Give “Tags” of “Create a task” a value, or remove it."
    }
