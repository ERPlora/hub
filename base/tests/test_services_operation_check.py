"""``base.operation.check``: what a write would refuse, asked before the assistant of the browser shows its card."""

import pytest
from live.context import OperationContext
from live.errors import NotFound, PermissionDenied
from live.meta import all_live_app_configs
from live.operations import get, registry

from base import approvals, cards
from base.cards import card_reads, check_of
from base.operation_description import description_of
from base.operations_told import _purpose
from base.permissions import VIEW_HOME
from base.services.operation_check import approved_as
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

CHECK = "base.operation.check"
UNKNOWN = "0192f5a0-0000-7000-8000-000000000001"


#: Whoever sees the Home and does nothing else by themselves.
STAFF = frozenset({VIEW_HOME})


def asking(permissions: frozenset[str] | None = None) -> OperationContext:
    """Whoever holds ``permissions``; the owner, with every one, when none are given."""
    everything = frozenset(permission for config in all_live_app_configs() for permission in config.permissions)
    return OperationContext(scope=A, actor="ana", permissions=everything if permissions is None else permissions)


def check(operation: str, input: dict, permissions: frozenset[str] | None = None) -> dict | None:
    op = get(CHECK)
    return op(asking(permissions), op.input(operation=operation, input=input)).model_dump(mode="json")["refused"]


def made_tag() -> str:
    tag = get("customer.tag.create")
    return str(tag(asking(), tag.input(name="VIP")).id)


def test_whoever_sees_the_home_asks_it_and_the_assistant_of_the_server_does_not():
    op = get(CHECK)
    assert (op.permission, op.not_for_models) == (get("base.operation.words").permission, "system")
    with pytest.raises(PermissionDenied):
        op(asking(frozenset({"sale.view"})), op.input(operation="x", input={}))


def test_its_documentation_tells_it_whole_and_its_example_is_taken():
    op = get(CHECK)
    assert not _purpose(description_of(op)).endswith("…")
    [example] = op.input.model_config["json_schema_extra"]["examples"]
    assert check(**example) is None


def test_only_a_write_is_checked():
    for name in ("nothing.at.all", "inventory.product.list"):
        with pytest.raises(NotFound):
            check(name, {})


def test_data_the_write_does_not_take_are_refused_field_by_field():
    assert check_of(get("demo.item.create")) is None
    refused = check("demo.item.create", {})
    assert (refused["outcome"], refused["code"], list(refused["fields"])) == ("error", "invalid_payload", ["name"])


def test_a_record_that_is_not_there_is_refused_by_the_check_the_write_declares():
    refused = check("customer.tag.delete", {"id": UNKNOWN})
    assert (refused["outcome"], refused["code"]) == ("error", "customer.tag_unavailable")
    assert refused["message"]


def test_what_the_write_would_take_is_not_refused_and_nothing_is_written():
    made = made_tag()
    assert check("customer.tag.delete", {"id": made}) is None
    assert check("customer.tag.delete", {"id": made}) is None


def test_whoever_a_manager_approves_the_write_for_gets_its_card():
    """The check asks for the permission of its write, which the approval gives: the card comes first, then the PIN."""
    made = made_tag()
    assert approvals.label_of(get("customer.tag.update"))
    assert check("customer.tag.update", {"id": made, "name": "Oro"}, STAFF) is None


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
    monkeypatch.setattr(cards, "card", lambda *args, **kwargs: {"fields": []})
    for write in writes:
        asked.clear()
        assert check(write.name, {}) is None
        declared = check_of(write)
        assert asked == ([declared] if isinstance(declared, str) else list(declared)), write.name
