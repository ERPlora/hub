"""Every refusal of saving an automation names what it speaks of with the words of the screens, never with its internal
name: what the app of a recipe fixes on it (FLOW-F36), the data an «Ask the assistant» step fixes (FLOW-F37) and what
the business does not have, has turned off or may not leave to an automation (FLOW-F11, FLOW-F12). Two walks keep
the whole class, in English and in Spanish:

- every recipe the business can turn on that fixes something: each condition of its «Only when…» and each datum its
  steps fix, taken off one by one;
- every text of Automations with a blank (every module of ``apps.flow``), each from what gets it through
  ``flow.flow.create``, ``flow.flow.update`` or ``flow.flow.grant`` (or the assistant's ``flow.flow.check`` before
  them). A text without a blank cannot show an internal name and is left out; the few with a blank that saving an
  automation never says are left out below, each with why. A text added without its case or its reason fails.
"""

import importlib
import inspect
import pkgutil
import re

import pydantic
import pytest
from django.utils import translation
from django.utils.functional import Promise
from live.errors import InvalidPayload, PermissionDenied
from live.models import OutboxEvent
from live.operations import registry

import apps.flow
from apps.flow import phrasing, recipes
from apps.flow.queries.catalog import grantable_operations, needs_a_person
from apps.flow.services import flow_document
from base import assistant as hub_assistant
from base.tests.po import catalogue_key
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


def refusals(name: str, data: dict, language: str, permissions: set[str] | None = None) -> list[str]:
    """What saving or allowing ``data`` through the operation ``name`` is refused with, field by field: the screen
    shows a refused input (``pydantic``) and a refused write alike."""
    caller = ctx_for("hub_owner", language=language, permissions=permissions)
    with translation.override(language), pytest.raises((InvalidPayload, PermissionDenied, pydantic.ValidationError)) as caught:
        run(name, data, caller)
    if isinstance(caught.value, pydantic.ValidationError):
        return [error["msg"].removeprefix("Value error, ") for error in caught.value.errors()]
    return list(caught.value.fields.values()) or [caught.value.message]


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


# --- Every other text of Automations with a blank -----------------------------------------------------------------


def said_in_english(text: Promise) -> str:
    """A lazy text as written: a plural by its singular, since one whose number comes from the formatting is empty."""
    key = catalogue_key(text)
    return key[0] if isinstance(key, tuple) else key


def worded_texts() -> dict[tuple[str, str], Promise]:
    """Every text of Automations with a blank, by the module that writes it (``queries.problems``) and its name."""
    found = {}
    for info in pkgutil.walk_packages(apps.flow.__path__, "apps.flow."):
        if ".tests" in info.name or ".migrations" in info.name:
            continue
        module = importlib.import_module(info.name)
        source = inspect.getsource(module)
        for name, value in vars(module).items():
            written_here = isinstance(value, Promise) and re.search(rf"^{name} = (_|ngettext_lazy)\(", source, re.MULTILINE)
            with translation.override("en"):
                if written_here and "%(" in said_in_english(value):
                    found[(info.name.removeprefix("apps.flow."), name)] = value
    return found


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


def granting(operations: list[str], permissions: set[str] | None = None) -> dict:
    return {"op": "flow.flow.grant", "data": {"id": str(make_flow(grants=[]).id), "operations": operations}, "permissions": permissions}


def creating(document: dict) -> dict:
    return {"op": "flow.flow.create", "data": document}


LATER = {"id": "s2", "kind": "query", "operation": "customer.customer.by_phone", "params": {"phone": "input.phone"}}


def not_brought() -> dict:
    """An «Only when…» on the payment method of what the last customer card created here did not bring."""
    OutboxEvent.objects.create(scope_kind=A.kind, scope_key=A.key, name="customer.customer.created", payload={"name": "Ana"})
    trigger = {"kind": "event", "event": "customer.customer.created", "filter": {"input.payment_method_name": {"eq": "Card"}}}
    return creating({"trigger": trigger, "steps": [TASK_STEP]})


#: Each text and what gets it: ``(module, name)`` → the operation, its data and, if not the owner's, the caller's
#: permissions. Tasks is turned off first for the ones in ``OFF``.
CASES = {
    ("queries.problems", "UNKNOWN_EVENT"): lambda: creating({"trigger": {"kind": "event", "event": "spa.sauna.heated"}, "steps": [TASK_STEP]}),
    ("queries.problems", "UNKNOWN_ACTION"): lambda: creating({"steps": [TASK_STEP | {"operation": "task.task.release_member"}]}),
    ("queries.problems", "OFF_EVENT"): lambda: creating({"trigger": {"kind": "event", "event": "task.task.created"}, "steps": []}),
    ("queries.problems", "OFF_ACTION"): lambda: creating({"steps": [TASK_STEP]}),
    ("queries.problems", "NOT_AN_ACTION"): lambda: creating({"steps": [TASK_STEP | {"operation": "customer.customer.detail"}]}),
    ("queries.problems", "NOT_A_READ"): lambda: creating({"steps": [TASK_STEP | {"kind": "query"}]}),
    ("queries.problems", "HIGH_RISK"): lambda: creating({"steps": [TASK_STEP | {"operation": "sale.order.void", "params": {}}]}),
    ("queries.problems", "ASK_FIRST_ONLY"): lambda: granting([CANCEL]),
    ("queries.problems", "BAD_HTTP_GRANT"): lambda: granting(["http:https://api.example.com/orders"]),
    ("queries.problems", "NOT_FOR_THE_ASSISTANT"): lambda: creating(assistant([not_for_the_assistant()])),
    ("queries.event_data", "NOT_BROUGHT"): not_brought,
    ("queries.literals", "PINNED_REFUSED"): lambda: creating(assistant(["task.task.create"], {"task.task.create": {"due_date": "15/01/2027"}})),
    ("queries.pinned", "PINNED_NOT_A_TOOL"): lambda: creating(assistant([CANCEL], {UPDATE: {"on_behalf_of": "input.customer"}})),
    ("queries.pinned", "PINNED_NO_INPUT"): lambda: creating(assistant([CANCEL], {CANCEL: {"customer_id": "input.customer"}})),
    ("queries.pinned", "PINNED_EMPTY"): lambda: creating(assistant([CANCEL], {CANCEL: {"on_behalf_of": ""}})),
    ("schemas.fields", "BAD_PATH"): lambda: creating({"steps": [{"id": "s1", "kind": "condition", "when": {"secret.SHOP_TOKEN": {"eq": 1}}}]}),
    ("schemas.fields", "DUPLICATE_STEP"): lambda: creating({"steps": [TASK_STEP, TASK_STEP]}),
    ("schemas.fields", "STEP_READS_LATER"): lambda: creating({"steps": [TASK_STEP | {"params": {"title": "{{steps.s2.id}}"}}, LATER]}),
    ("schemas.fields", "CALL_ONLY"): lambda: creating({"steps": [TASK_STEP | {"params": {"title": "{{secret.SHOP_TOKEN}}"}}]}),
    ("services.writes", "GRANT_BEYOND_CALLER"): lambda: granting(["task.task.create"], {"flow.view", "flow.manage"}),
}
#: A step that reads a datum of a step the automation no longer has: as the screens name it, its datum alone.
GONE = {"op": "flow.flow.create", "data": {"steps": [TASK_STEP | {"params": {"title": "{{steps.s7.total}}"}}]}}
#: The ones the walk of the recipes gets.
WALKED = {("services.flow_document", "FIXED_CLAUSE"), ("services.flow_document", "FIXED_PIN")}
OFF = {("queries.problems", "OFF_EVENT"), ("queries.problems", "OFF_ACTION")}
#: Texts with a blank that saving an automation or allowing it something never says, by module, and why.
NEVER_WHEN_SAVING = {
    "queries.reasons": "what a run says when it stops: test_reason_language.py and the History's tests keep them in words",
    "queries.questions": "the card of a question waiting for a yes, named with the action's words",
    "services.questions": "answering a question: it names the action with its words",
    "queries.runs": "resuming a run: its blank is a number of days",
    "recipes": "why an app's recipe is set aside: its blanks hold the app's own mistake, and test_recipes.py keeps every "
    "recipe an app brings offered, never set aside",
    "services.stored_secrets": "the secrets of «Call another system»: its blank is the name the person gave the secret",
}
#: Refusals whose blank only holds what the person wrote, never one of our names: there are no other words for it.
THE_PERSONS_OWN = {
    ("schemas.fields", "BAD_HEADER"): "the name of a header of a call",
    ("schemas.fields", "KEY_IN_STEP"): "the name of a header of a call",
    ("schemas.fields", "BAD_OPERATOR"): "a way of comparing that is none of ours",
    ("schemas.fields", "STEP_READS_NOTHING"): "what they wrote between braces, which is no datum",
    ("queries.problems", "NO_SECRET"): "the name of a secret",
    ("queries.flows", "AMBIGUOUS_FLOW"): "what they looked for and the names of their automations",
}
#: Not a refusal: the name a copy takes, from the name the person wrote.
NOT_A_REFUSAL = {("services.flows", "COPY_OF")}


def test_every_text_with_a_blank_has_its_case_or_why_it_has_none():
    texts = set(worded_texts())
    left_out = {key for key in texts if key[0] in NEVER_WHEN_SAVING} | set(THE_PERSONS_OWN) | NOT_A_REFUSAL
    assert texts - left_out == set(CASES) | WALKED
    assert set(THE_PERSONS_OWN) | NOT_A_REFUSAL <= texts
    assert {key[0] for key in texts if key[0] in NEVER_WHEN_SAVING} == set(NEVER_WHEN_SAVING)


@pytest.mark.parametrize("language", LANGUAGES)
@pytest.mark.parametrize("case", sorted(CASES), ids="{0[0]}.{0[1]}".format)
def test_every_refusal_names_what_it_speaks_of_in_words(case, language, django_capture_on_commit_callbacks):
    if case in OFF:
        with django_capture_on_commit_callbacks(using=current_alias(), execute=True):
            run("base.app.disable", {"app": "task"})
    asked = CASES[case]()
    said = refusals(asked["op"], asked["data"], language, asked.get("permissions"))
    with translation.override(language):
        assert any(worded_as(worded_texts()[case], message) for message in said), said
    assert {message: internal_codes_in(message) for message in said if internal_codes_in(message)} == {}


@pytest.mark.parametrize("language", LANGUAGES)
def test_a_datum_of_a_step_it_no_longer_has_is_named_by_its_words(language):
    said = refusals(GONE["op"], GONE["data"], language)
    total = phrasing.field_label("total", phrasing.Phrasing(language))
    quoted = {"en": f"“{total}”", "es": f"«{total}»"}[language]
    assert any(quoted in message for message in said), said
    assert {message: internal_codes_in(message) for message in said if internal_codes_in(message)} == {}
