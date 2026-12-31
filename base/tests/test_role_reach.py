"""What the assistant of the browser is told of the person's role (BASE-F100): whom it serves and the writes of the apps
on that their role does not let them run, with who can.

Its index lists every operation of the apps on, whatever the person may do, so a waiter whose role says «No» to voiding
a sale got its card, typed CONFIRMAR and only then heard the refusal (hub#5398). Now the writes no approval lifts for
them are named apart, by who can do them, and the page shows no card for one.
"""

import re

import pytest
from live.context import OperationContext
from live.operations import get

from base import activation, role_reach
from base.assistant import tools as shared
from base.models import Membership
from base.permissions import access_for
from base.roles import APPROVAL, OFF
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.test_not_theirs import waiter

__all__ = ["in_business_a"]

pytestmark = HUB_DB

VOID = "sale.sale.void"
REFUND = "sale.sale.refund"
CREATE = "sale.sale.create"


def test_the_writes_their_role_says_no_to_are_named_by_who_can_and_not_the_ones_a_manager_may_approve(make_user):
    reach = role_reach.reach(waiter(make_user, OFF))

    assert VOID in reach["denied"]
    assert REFUND not in reach["denied"]
    assert CREATE not in reach["denied"]
    assert "You talk to the «Camarero QA» of this business." in reach["told"]
    who = next(line for line in reach["told"].split("\n") if line.startswith("- a «Encargado» or the «Propietario» can: "))
    assert re.search(r"\bsale\.sale\([^)]*\bvoid\b", who)


def test_a_void_a_manager_may_approve_is_theirs_with_the_approval(make_user):
    assert VOID not in role_reach.reach(waiter(make_user, APPROVAL))["denied"]


def test_only_writes_of_the_apps_on_that_the_assistant_does_are_named(make_user, monkeypatch):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"reservation"}))
    denied = role_reach.reach(waiter(make_user, OFF))["denied"]

    assert denied
    assert all(get(name).kind == "command" for name in denied)
    assert all(shared.is_tool(get(name)) for name in denied)
    assert not any(name.startswith("reservation.") for name in denied)


def test_what_only_who_runs_the_business_does_is_theirs_to_ask_of_the_owner_or_an_administrator(make_user):
    member = make_user("leo", host=A.key, role=Membership.Role.EMPLOYEE)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="es")
    reach = role_reach.reach(ctx)

    assert "You talk to the «Empleado» of this business." in reach["told"]
    assert any(line.startswith("- the «Propietario» or an «Administrador» can: ") for line in reach["told"].split("\n"))


def test_the_owner_is_told_whom_it_serves_and_no_write_out_of_their_role(make_user):
    member = make_user("olga", host=A.key, role=Membership.Role.OWNER)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="en")
    reach = role_reach.reach(ctx)

    assert reach == {"told": "You talk to the «Owner» of this business.", "denied": []}


@pytest.mark.parametrize("actor", ["automation", None])
def test_a_caller_that_is_no_person_of_the_business_is_told_nothing(actor):
    ctx = OperationContext(scope=A, actor=actor, permissions=frozenset({"base.view_home"}), language="en")

    assert role_reach.reach(ctx) == {"told": "", "denied": []}
