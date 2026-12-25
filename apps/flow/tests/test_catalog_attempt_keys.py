"""A key of the caller's attempt at a write (``base/attempt_key.py``) is never a datum an automation is offered
(FLOW-F11, FLOW-F37): neither in «Add information» of a step nor in «Fix a datum» of «Ask the assistant». It is made
once per write by whoever writes, so fixed in an automation every run after the first answers what the first one
made and makes nothing, while the history says each one ended well. The catalog leaves it out by the mark its schema
carries, as the assistant's card does (``live.assistant.is_attempt_key``), whatever its name and whichever action
declares it. A key the action requires is what it acts by («Find a sale by its key»), and it stays."""

import pytest
from live.assistant import input_schema, is_attempt_key, resolved
from live.errors import InvalidPayload
from live.operations import Operation, registry
from ninja import Schema

from base.attempt_key import AttemptKey

from .conftest import HUB_DB, run

pytestmark = HUB_DB

#: The actions of the catalog that take a key of the caller's attempt today.
TAKING_ONE = ("customer.customer.create", "invoice.quote.create", "tip.tip.add")


def marked(name: str) -> set[str]:
    """The data of the action ``name`` its own schema marks as a key of the caller's attempt and does not require."""
    schema = input_schema(registry[name])
    defs = schema.get("$defs", {})
    required = set(schema.get("required", []))
    return {
        datum
        for datum, prop in schema.get("properties", {}).items()
        if datum not in required and is_attempt_key(resolved(prop, defs))
    }


def offered(name: str) -> set[str]:
    """The data the catalog offers for the action ``name``."""
    actions = {action.name: action for action in run("flow.catalog.read").actions}
    return {field.name for field in actions[name].fields}


@pytest.mark.parametrize("name", TAKING_ONE)
def test_an_action_that_takes_a_key_of_the_callers_attempt_is_offered_without_it(name):
    assert marked(name) == {"attempt_key"}
    assert "attempt_key" not in offered(name)
    assert offered(name)


def test_no_action_of_the_catalog_offers_a_key_of_the_callers_attempt():
    actions = run("flow.catalog.read").actions
    leaked = {action.name: sorted(marked(action.name) & {field.name for field in action.fields}) for action in actions}
    assert set(TAKING_ONE) <= {action.name for action in actions if marked(action.name)}
    assert {name: data for name, data in leaked.items() if data} == {}


class _WelcomeIn(Schema):
    name: str
    retry: AttemptKey | None = None


#: An action an app adds later, whose key goes by a name of its own: what leaves it out is its mark, not a list.
WELCOME = Operation(
    name="customer.customer.welcome",
    kind="command",
    permission="customer.manage",
    input=_WelcomeIn,
    output=Schema,
    expose_api=False,
    ai={"description": "Welcomes a customer."},
    fn=lambda ctx, data: {},
)


@pytest.mark.parametrize(
    ("name", "key"),
    [("sale.sale.by_idempotency_key", "idempotency_key"), ("sale.refund.by_idempotency_key", "idempotency_key")],
)
def test_a_key_the_action_requires_is_still_offered(name, key):
    assert key in offered(name)


def test_an_action_added_later_is_offered_without_its_key_whatever_it_is_called(monkeypatch):
    monkeypatch.setitem(registry, WELCOME.name, WELCOME)
    assert marked(WELCOME.name) == {"retry"}
    assert offered(WELCOME.name) == {"name"}


def test_an_ask_the_assistant_step_cannot_fix_a_key_of_the_callers_attempt():
    step = {
        "id": "s1",
        "kind": "assistant",
        "prompt": "Add {{input.name}} as a customer",
        "tools": ["customer.customer.create"],
        "pinned": {"customer.customer.create": {"attempt_key": "fixed-key-1"}},
    }
    with pytest.raises(InvalidPayload) as refused:
        run("flow.flow.create", {"name": "New customer", "trigger": {"kind": "manual"}, "steps": [step]})
    assert refused.value.code == "invalid_payload"
    assert set(refused.value.fields) == {"steps.0.pinned"}
