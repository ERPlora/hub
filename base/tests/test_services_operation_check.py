"""``base.operation.check``: what a write would refuse, asked before the assistant of the browser shows its card."""

import pytest
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.operations import Hidden, get, registry

from base import approvals
from base.assistant import card_reads
from base.assistant.cards import check_of
from base.permissions import permissions_for_role
from base.services.operation_check import approved_as
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

CHECK = "base.operation.check"
UNKNOWN = "0192f5a0-0000-7000-8000-000000000001"


def check(operation: str, input: dict, role: str = "hub_owner") -> dict | None:
    op = get(CHECK)
    ctx = OperationContext(scope=A, actor="ana", permissions=permissions_for_role(role))
    return op(ctx, op.input(operation=operation, input=input)).model_dump(mode="json")["refused"]


def test_whoever_sees_the_home_asks_it_and_the_assistant_of_the_server_does_not():
    op = get(CHECK)
    assert (op.permission, op.ai) == (get("base.operation.words").permission, Hidden(reason="system"))
    with pytest.raises(PermissionDenied):
        op(OperationContext(scope=A, actor="ana", permissions=frozenset({"sale.view"})), op.input(operation="x", input={}))


def test_only_a_write_is_checked():
    for name in ("nothing.at.all", "inventory.product.list"):
        with pytest.raises(NotFound):
            check(name, {})


def test_data_the_write_does_not_take_are_refused_field_by_field():
    refused = check("inventory.product.set_sold_out", {"id": "x"})
    assert (refused["outcome"], refused["code"]) == ("error", "invalid_payload")
    assert "id" in refused["fields"]


def test_a_record_that_is_not_there_is_refused_by_the_check_the_write_declares():
    refused = check("customer.tag.delete", {"id": UNKNOWN})
    assert (refused["outcome"], refused["code"]) == ("error", "customer.tag_not_found")
    assert refused["message"]


def test_what_the_write_would_take_is_not_refused_and_nothing_is_written():
    tag = get("customer.tag.create")
    owner = OperationContext(scope=A, actor="ana", permissions=permissions_for_role("hub_owner"))
    made = tag(owner, tag.input(name="VIP"))
    assert check("customer.tag.delete", {"id": str(made.id)}) is None
    assert check("customer.tag.delete", {"id": str(made.id)}) is None


def test_whoever_a_manager_approves_the_write_for_gets_its_card():
    """The check asks for the permission of its write, which the approval gives: the card comes first, then the PIN."""
    assert "customer.configure" not in permissions_for_role("hub_employee")
    tag = get("customer.tag.create")
    owner = OperationContext(scope=A, actor="ana", permissions=permissions_for_role("hub_owner"))
    made = tag(owner, tag.input(name="VIP"))
    assert approvals.label_of(get("customer.tag.update"))
    assert check("customer.tag.update", {"id": str(made.id), "name": "Oro"}, "hub_employee") is None


def test_the_managers_door_a_write_declares_does_the_same_and_a_manager_may_approve_it():
    declared = {op.name: get(approved_as(op)) for op in registry.values() if approved_as(op)}
    assert declared["sale.order.void"].name == "sale.order.void_ordered"
    for name, door in declared.items():
        assert (door.kind, door.input) == ("command", get(name).input), name
        assert approvals.label_of(door), name


def test_the_check_of_every_write_that_declares_one_is_asked(monkeypatch):
    """No app is left out: whatever a write declares to be checked with is what the page hears before its card."""
    writes = [op for op in registry.values() if op.kind == "command" and check_of(op)]
    assert len(writes) > 200
    asked = []

    def run(ctx, write, read, data):
        asked.append(read.name)
        return None, read.output.model_construct()

    monkeypatch.setattr(card_reads, "run", run)
    monkeypatch.setattr("live.assistant.invalid_arguments", lambda op, data: None)
    for write in writes:
        asked.clear()
        assert check(write.name, {}) is None
        declared = check_of(write)
        assert asked == ([declared] if isinstance(declared, str) else list(declared)), write.name
