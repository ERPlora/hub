"""Which operations the assistant of the browser may use for a person: what ``base.operation.find`` finds and
``base.help.get`` names."""

from live.context import OperationContext
from live.operations import registry

from base import activation
from base.permissions import VIEW_HOME
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.usable_operations import usable_by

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
