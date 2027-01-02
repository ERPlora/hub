"""Which operations the assistant of the browser may use for a person: what ``base.operation.find`` finds and
``base.help.get`` names."""

from dataclasses import replace

import pytest
from live.context import OperationContext
from live.operations import Hidden, Operation, get, registry
from live.screens import on_screen

from base import activation
from base.assistant.tools import is_tool
from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.usable_operations import offered_to_a_model, usable_by

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def usable(name: str, *permissions: str, actor: str = "ana") -> bool:
    ctx = OperationContext(scope=A, actor=actor, permissions=frozenset({VIEW_HOME, *permissions}))
    return usable_by(ctx)(name)


def test_what_a_screen_uses_and_the_person_may_run_is_theirs():
    assert usable("customer.customer.create", "customer.*")
    assert not usable("customer.customer.create", "customer.view")


def test_what_a_manager_may_approve_is_theirs_too(make_user):
    employee = make_user("eva", host=A.key, role="hub_employee")
    assert usable("sale.sale.refund", "sale.view", actor=employee)


def test_what_no_screen_uses_or_nobody_declares_is_not():
    assert "table.table.find" in registry
    assert not usable("table.table.find", "*")
    assert not usable("table.zone.gone", "*")


def test_what_is_never_done_from_the_chat_is_not():
    assert not any(usable(name, "*") for name in ("base.pin.set", "base.hub.reset", "base.api_key.create"))


def test_nothing_of_an_app_that_is_off_is(monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"sale"}))
    assert not usable("sale.sale.refund", "*")


def told_apart(op: Operation) -> Operation:
    """``op`` without ``ai=``: what it kept out of the assistant of a screen's operation, said in ``not_for_models=``."""
    hidden = op.ai_spec()
    reason = hidden.reason if isinstance(hidden, Hidden) else None
    if reason is None and on_screen(op.name) and not is_tool(op):
        reason = "system"
    return replace(op, ai=None, confirm=op.confirmation, not_for_models=reason)


def test_what_a_model_is_offered_is_what_the_assistant_did_and_a_screen_does_too():
    tools = {name for name, op in registry.items() if is_tool(op) and on_screen(name)}
    assert len(tools) > 800
    assert {name for name, op in registry.items() if offered_to_a_model(told_apart(op))} == tools


@pytest.mark.parametrize(
    "change", [{"not_for_models": "system"}, {"permission": "demo.nobody"}, {"permission": None}, {"name": "demo.item.gone"}]
)
def test_what_says_why_not_what_nobody_may_be_given_and_what_no_screen_uses_is_not_offered(change):
    op = replace(get("demo.item.create"), ai=None)
    assert offered_to_a_model(op)
    assert not offered_to_a_model(replace(op, **change))


def test_what_is_never_done_from_the_chat_is_not_offered():
    never = ("base.pin.set", "base.hub.reset", "base.api_key.create")
    assert not any(offered_to_a_model(replace(get(name), ai=None, not_for_models=None)) for name in never)
