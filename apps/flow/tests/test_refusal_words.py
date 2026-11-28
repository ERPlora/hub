"""Every refusal of saving an automation names what it speaks of with the words of the screens, never with its internal
name: what the app of a recipe fixes on it (FLOW-F36), the data an «Ask the assistant» step fixes (FLOW-F37) and what
the business does not have, has turned off or may not leave to an automation (FLOW-F11, FLOW-F12). Two walks keep
the whole class, in English and in Spanish:

- every recipe the business can turn on that fixes something: each condition of its «Only when…» and each datum its
  steps fix, taken off one by one;
- every refusal the three places that word them have (``queries.problems``, ``queries.pinned`` and
  ``services.flow_document``), each from a document that gets it: a refusal added there without its case here fails.
"""

import re

import pytest
from django.utils import translation
from django.utils.functional import Promise
from live.errors import InvalidPayload
from live.operations import registry

from apps.flow import phrasing, recipes
from apps.flow.queries import pinned, problems
from apps.flow.queries.catalog import grantable_operations, needs_a_person
from apps.flow.services import flow_document
from base import assistant as hub_assistant
from base.tenancy.context import current_alias

from .conftest import A, HUB_DB, TASK_STEP, ctx_for, make_flow, run
from .internal_codes import internal_codes_in

pytestmark = HUB_DB

LANGUAGES = ("en", "es")
CANCEL = "reservation.reservation.cancel"
UPDATE = "reservation.reservation.update"


def worded_as(template: Promise, message: str) -> bool:
    """Whether ``message`` is ``template`` (in the active language) with its blanks filled in."""
    pattern = re.escape(str(template))
    pattern = re.sub(r"%\\\(\w+\\\)s", ".+", pattern)
    return re.fullmatch(pattern, message) is not None


def refused(name: str, data: dict, language: str) -> InvalidPayload:
    with translation.override(language), pytest.raises(InvalidPayload) as caught:
        run(name, data, ctx_for("hub_owner", language=language))
    return caught.value


# --- What the app of a recipe fixes ----------------------------------------------------------------------------------


def built_fixing_something() -> list[tuple[str, dict]]:
    """``(flow id, what its app fixes)`` of every recipe on offer that fixes something, each turned on."""
    built = []
    for recipe in recipes.shelf(A)[0]:
        flow_id = str(run("flow.recipe.enable", {"recipe": recipe.ref}, ctx_for("hub_owner")).flow.id)
        fixed = run("flow.flow.detail", {"id": flow_id}).model_dump(mode="json")["fixed_by_app"]
        if fixed:
            built.append((flow_id, fixed))
    return built


def without_clause(shown: dict, path: str) -> dict:
    trigger = {**shown["trigger"], "filter": {key: value for key, value in shown["trigger"]["filter"].items() if key != path}}
    return {"id": shown["id"], "trigger": trigger}


def with_empty_pin(shown: dict, step_id: str, tool: str, field: str) -> dict:
    steps = [
        {**step, "pinned": {**step["pinned"], tool: {**step["pinned"][tool], field: ""}}} if step["id"] == step_id else step
        for step in shown["steps"]
    ]
    return {"id": shown["id"], "steps": steps}


@pytest.mark.parametrize("language", LANGUAGES)
def test_taking_off_what_an_app_fixes_is_refused_naming_it_in_words(language):
    built = built_fixing_something()
    assert {fixed["app"] for _flow_id, fixed in built} >= {"appointment", "whatsapp_inbox"}
    said = phrasing.Phrasing(language)
    seen: dict[str, list[str]] = {}
    for flow_id, fixed in built:
        shown = run("flow.flow.detail", {"id": flow_id}).model_dump(mode="json")
        for path in fixed["filter"]:
            error = refused("flow.flow.update", without_clause(shown, path), language)
            message = error.fields["trigger.filter"]
            with translation.override(language):
                assert worded_as(flow_document.FIXED_CLAUSE, message), message
            assert phrasing.path_label(path, said) in message, message
            seen[message] = internal_codes_in(message)
        for step_id, tools in fixed["pinned"].items():
            index = next(i for i, step in enumerate(shown["steps"]) if step["id"] == step_id)
            for tool, fields in tools.items():
                for field in fields:
                    error = refused("flow.flow.update", with_empty_pin(shown, step_id, tool, field), language)
                    message = error.fields[f"steps.{index}.pinned"]
                    with translation.override(language):
                        assert worded_as(flow_document.FIXED_PIN, message), message
                    assert phrasing.field_label(field, said) in message, message
                    assert phrasing.action_label(registry[tool], language) in message, message
                    seen[message] = internal_codes_in(message)
    assert seen
    assert {message: codes for message, codes in seen.items() if codes} == {}


# --- Every other refusal of saving one ------------------------------------------------------------------------------


def assistant(tools: list[str], pinned_data: dict | None = None) -> dict:
    step = {"id": "s1", "kind": "assistant", "prompt": "Help {{input.name}}", "tools": tools, "mode": "ask"}
    return {"steps": [step | ({"pinned": pinned_data} if pinned_data else {})]}


def not_for_the_assistant() -> str:
    """An action this business may leave to an automation that the assistant cannot use."""
    return next(
        name
        for name, op in grantable_operations(A).items()
        if not hub_assistant.tools.is_tool(op) and not needs_a_person(op)
    )


def granting(operations: list[str]) -> tuple[str, dict]:
    return "flow.flow.grant", {"id": str(make_flow(grants=[]).id), "operations": operations}


def creating(document: dict) -> tuple[str, dict]:
    return "flow.flow.create", document


#: Each refusal and what gets it: ``(module, constant)`` → the operation and its data. ``off`` turns Tasks off first.
CASES = {
    ("problems", "UNKNOWN_EVENT"): lambda: creating({"trigger": {"kind": "event", "event": "spa.sauna.heated"}, "steps": [TASK_STEP]}),
    ("problems", "UNKNOWN_ACTION"): lambda: creating({"steps": [TASK_STEP | {"operation": "task.task.release_member"}]}),
    ("problems", "OFF_EVENT"): lambda: creating({"trigger": {"kind": "event", "event": "task.task.created"}, "steps": []}),
    ("problems", "OFF_ACTION"): lambda: creating({"steps": [TASK_STEP]}),
    ("problems", "NOT_AN_ACTION"): lambda: creating({"steps": [TASK_STEP | {"operation": "customer.customer.detail"}]}),
    ("problems", "NOT_A_READ"): lambda: creating({"steps": [TASK_STEP | {"kind": "query"}]}),
    ("problems", "HIGH_RISK"): lambda: creating({"steps": [TASK_STEP | {"operation": "sale.order.void", "params": {}}]}),
    ("problems", "ASK_FIRST_ONLY"): lambda: granting([CANCEL]),
    ("problems", "NO_SECRET"): lambda: creating(
        {"steps": [{"id": "s1", "kind": "http", "method": "GET", "url": "https://api.example.com/{{secret.SHOP_TOKEN}}"}]}
    ),
    ("problems", "BAD_HTTP_GRANT"): lambda: granting(["http:https://api.example.com/orders"]),
    ("problems", "NOT_FOR_THE_ASSISTANT"): lambda: creating(assistant([not_for_the_assistant()])),
    ("pinned", "PINNED_NOT_A_TOOL"): lambda: creating(assistant([CANCEL], {UPDATE: {"on_behalf_of": "input.customer"}})),
    ("pinned", "PINNED_NO_INPUT"): lambda: creating(assistant([CANCEL], {CANCEL: {"customer_id": "input.customer"}})),
    ("pinned", "PINNED_EMPTY"): lambda: creating(assistant([CANCEL], {CANCEL: {"on_behalf_of": ""}})),
    ("flow_document", "PAST_DATE"): lambda: creating({"trigger": {"kind": "at", "at": "2020-01-01T09:00:00+00:00"}, "steps": [TASK_STEP]}),
}
#: The ones the walk of the recipes gets.
WALKED = {("flow_document", "FIXED_CLAUSE"), ("flow_document", "FIXED_PIN")}
OFF = {("problems", "OFF_EVENT"), ("problems", "OFF_ACTION")}
MODULES = {"problems": problems, "pinned": pinned, "flow_document": flow_document}


def test_every_refusal_of_saving_one_has_its_case_here():
    worded = {(label, name) for label, module in MODULES.items() for name, value in vars(module).items() if isinstance(value, Promise)}
    assert worded == set(CASES) | WALKED


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("case", sorted(CASES), ids="{0[0]}.{0[1]}".format)
def test_every_refusal_of_saving_one_names_what_it_speaks_of_in_words(case, language, django_capture_on_commit_callbacks):
    if case in OFF:
        with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
            run("base.app.disable", {"app": "task"})
    name, data = CASES[case]()
    error = refused(name, data, language)
    label, constant = case
    with translation.override(language):
        assert any(worded_as(getattr(MODULES[label], constant), message) for message in error.fields.values()), error.fields
    assert {field: internal_codes_in(message) for field, message in error.fields.items() if internal_codes_in(message)} == {}
