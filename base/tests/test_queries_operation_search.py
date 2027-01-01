"""``base.operation.find``: what does something a person asks, of what their business has on and their role lets them."""

import pytest
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import Hidden, get, registry
from pydantic import ValidationError

from base import activation, approvals, operations_catalog, operations_search, operations_search_index, operations_told
from base.assistant.tools import NOT_FROM_CHAT
from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, A, in_business_a

__all__ = ["in_business_a"]

pytestmark = HUB_DB

EVERYTHING = frozenset(op.permission for op in registry.values() if op.permission)
REFUND = {"english": "refund return money sale", "spanish": "devolver reembolsar dinero venta"}


def found(permissions=EVERYTHING, actor="ana", **data) -> dict:
    op = get("base.operation.find")
    ctx = OperationContext(scope=A, actor=actor, permissions=frozenset(permissions), language="es")
    return op(ctx, op.input(**(data or REFUND))).model_dump(mode="json")


def names(told: dict) -> set[str]:
    return {*told["operations"], *(line.split(" — ")[0].removesuffix("!") for line in told["choose_from"])}


def test_it_is_a_read_of_whoever_sees_the_home_and_no_tool_of_the_server_s_assistant():
    op = get("base.operation.find")
    assert (op.kind, op.permission, op.ai) == ("query", VIEW_HOME, Hidden(reason="system"))
    with pytest.raises(PermissionDenied):
        found({"sale.view"})


def test_it_finds_what_does_what_is_asked_with_its_contract_and_its_task():
    told = found()
    assert told["operations"]["sale.sale.refund"]["kind"] == "command"
    assert any("sale.sale.refund" in task for task in told["tasks"])


def test_it_finds_nothing_of_an_app_that_is_off(monkeypatch):
    assert any(name.startswith("sale.") for name in names(found()))
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"sale"}))
    told = found()
    assert names(told)
    assert not any(name.startswith("sale.") for name in names(told))
    assert not any("sale.sale." in task for task in told["tasks"])


def test_it_finds_nothing_their_role_does_not_let_them_nor_a_manager_may_approve():
    words = {"english": "create new customer", "spanish": "crear cliente nuevo"}
    assert "customer.customer.create" in names(found(**words))
    held = {VIEW_HOME, "customer.view"}
    told = names(found(held, **words))
    assert "customer.customer.list" in told
    assert "customer.customer.create" not in told
    assert all(registry[name].permission in held or approvals.label_of(registry[name]) for name in told)


def test_it_finds_what_a_manager_may_approve_for_them(make_user):
    employee = make_user("eva", host=A.key, role="hub_employee")
    assert "sale.sale.refund" in names(found({VIEW_HOME, "sale.view"}, actor=employee))


def test_it_never_finds_what_is_never_done_from_the_chat():
    """Revoking an API key, taking a PIN away, emptying the business: the person does them on their screen, whose link
    the assistant's instructions give (``base.assistant.not_from_chat``)."""
    asked = [
        ("base.api_key.revoke", {"english": "revoke api key", "spanish": "revocar clave api"}),
        ("base.person.pin_remove", {"english": "remove person pin", "spanish": "quitar pin persona"}),
        ("base.hub.reset", {"english": "reset empty business", "spanish": "vaciar restablecer negocio"}),
    ]
    assert [name for name, words in asked if name in names(found(**words))] == []


def test_it_never_finds_what_is_never_done_from_the_chat_even_when_the_catalogue_tells_it(monkeypatch):
    with monkeypatch.context() as whole:
        whole.setattr(operations_told, "NOT_FROM_CHAT", frozenset())
        platform = [(app, told) for app, told in operations_catalog.contracts_by_app() if app == "base"]
        catalog = operations_told.Catalog(platform)
        index = operations_search_index.index_of(catalog)
    monkeypatch.setattr(operations_told, "current", lambda: catalog)
    monkeypatch.setattr(operations_search_index, "current", lambda: index)
    revoke = {"english": "revoke api key", "spanish": "revocar clave api"}
    assert "base.api_key.revoke" in operations_search.find(catalog, index, **revoke, usable=lambda name: True)["operations"]
    assert not names(found(**revoke)) & set(NOT_FROM_CHAT)


def test_it_takes_both_languages_and_no_more_than_a_few_words():
    for data in ({"english": "sale"}, {"english": "", "spanish": ""}, {"english": "sale " * 50, "spanish": "venta"}):
        with pytest.raises(ValidationError):
            found(**data)
