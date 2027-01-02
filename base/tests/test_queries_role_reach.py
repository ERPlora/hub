"""What the assistant of the browser is told of the person's role (BASE-F100): whom it serves, the writes of the apps on
that their role does not let them run, with who can, and where it shows them only their own.

Its index lists every operation of the apps on, whatever the person may do, so a waiter whose role says «No» to voiding
a sale got its card, typed CONFIRMAR and only then heard the refusal (hub#5398). Now the writes no approval lifts for
them are named apart, by who can do them, and the page shows no card for one.

Its reads answer an employee who sees only theirs with only their rows, and nothing says so: «¿Cuánto se ha vendido
hoy?» got their own takings as the business's, and the appointment of a colleague's client «she has none» (hub#5401).
Now the apps whose records their role keeps to their own are named, and whether the figures they read are theirs alone.
"""

import re

import pytest
from live.context import OperationContext
from live.operations import get

from base import activation
from base.models import Membership
from base.permissions import access_for
from base.queries import role_reach
from base.roles import APPROVAL, OFF, ON
from base.tenancy.tests.business import HUB_DB, A, in_business_a
from base.tests.roles import a_role, held_by
from base.usable_operations import offered_to_a_model

__all__ = ["in_business_a"]

pytestmark = HUB_DB

VOID = "sale.sale.void"
REFUND = "sale.sale.refund"
CREATE = "sale.sale.create"


def waiter(make_user, void: str, language: str = "es") -> OperationContext:
    """The QA's «Camarero QA»: a copy of Employee whose role says ``void`` to voiding a sale and leaves refunds to a
    manager's approval."""
    member = make_user("eva", host=A.key, role=Membership.Role.EMPLOYEE)
    states = {"base__view_home": ON, "sale__view_sale": ON, "sale__add_sale": ON, "sale__take_payment": ON}
    held_by(member, a_role("Camarero QA", **states, sale__void_sale=void, sale__refund_sale=APPROVAL))
    return OperationContext(scope=A, actor=member, permissions=access_for(member, A), language=language)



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
    assert all(offered_to_a_model(get(name)) for name in denied)
    assert not any(name.startswith("reservation.") for name in denied)


def test_what_only_who_runs_the_business_does_is_theirs_to_ask_of_the_owner_or_an_administrator(make_user):
    member = make_user("leo", host=A.key, role=Membership.Role.EMPLOYEE)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="es")
    reach = role_reach.reach(ctx)

    assert "You talk to the «Empleado» of this business." in reach["told"]
    assert any(line.startswith("- the «Propietario» or an «Administrador» can: ") for line in reach["told"].split("\n"))


def test_the_accountancy_firm_is_told_that_no_approval_lifts_a_write(make_user):
    member = make_user("gema", host=A.key, role=Membership.Role.ACCOUNTANT)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="es")

    assert {VOID, REFUND} <= set(role_reach.reach(ctx)["denied"])


def test_the_owner_is_told_whom_it_serves_and_no_write_out_of_their_role(make_user):
    member = make_user("olga", host=A.key, role=Membership.Role.OWNER)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="en")
    reach = role_reach.reach(ctx)

    assert reach == {"told": "You talk to the «Owner» of this business.", "denied": []}


@pytest.mark.parametrize("actor", ["automation", None])
def test_a_caller_that_is_no_person_of_the_business_is_told_nothing(actor):
    ctx = OperationContext(scope=A, actor=actor, permissions=frozenset({"base.view_home"}), language="en")

    assert role_reach.reach(ctx) == {"told": "", "denied": []}


def line_of(told: str, start: str) -> str | None:
    return next((line for line in told.split("\n") if line.startswith(start)), None)


def own_apps(told: str) -> set[str]:
    line = line_of(told, role_reach.ONLY_THEIRS_START)
    return set() if line is None else set(line.removeprefix(role_reach.ONLY_THEIRS_START).split(":")[0].split(", "))


def a_person(make_user, **states) -> OperationContext:
    member = make_user("bea", host=A.key, role=Membership.Role.EMPLOYEE)
    if states:
        held_by(member, a_role("Estilista", **states))
    return OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="es")


def test_an_employee_is_told_the_apps_that_show_them_only_their_own_and_that_their_figures_are_theirs_alone(make_user):
    told = role_reach.reach(a_person(make_user))["told"]

    assert {"sale", "appointment"} <= own_apps(told)
    assert line_of(told, role_reach.ONLY_THEIRS_START).endswith(role_reach.ONLY_THEIRS_RULE)
    assert role_reach.FIGURES in told.split("\n")


def test_an_app_whose_records_they_all_see_is_not_named_and_the_figures_go_with_the_business_totals(make_user):
    states = {"base__view_home": ON, "sale__view_sale": ON, "sale__view_all_sales": ON}
    told = role_reach.reach(a_person(make_user, **states, base__view_business_totals=ON))["told"]

    assert "sale" not in own_apps(told)
    assert "appointment" in own_apps(told)
    assert role_reach.FIGURES not in told.split("\n")


def test_the_figures_of_who_sees_every_sale_but_not_the_business_totals_are_theirs_alone(make_user):
    states = {"base__view_home": ON, "sale__view_sale": ON, "sale__view_all_sales": ON}
    told = role_reach.reach(a_person(make_user, **states))["told"]

    assert "sale" not in own_apps(told)
    assert role_reach.FIGURES in told.split("\n")


def test_erplora_s_support_inside_a_business_is_told_whom_it_serves_as_the_screens_name_it(make_user):
    member = make_user("help", host=A.key, role=Membership.SUPPORT)
    ctx = OperationContext(scope=A, actor=member, permissions=access_for(member, A), language="en")

    assert role_reach.reach(ctx)["told"].startswith("You talk to the «ERPlora support» of this business.")
