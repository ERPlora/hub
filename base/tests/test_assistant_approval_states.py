"""What a role of the business says of a write a manager may approve, to the assistant (BASE-F100): it runs it, it asks for
the approval as the screen does, or the tool is not theirs: not offered, not found and not run, whatever pass comes with
its yes."""



import pytest
from live.context import OperationContext
from live.operations import get

from base import activation, assistant
from base.models import Membership
from base.models.roles import BusinessRole
from base.permissions import access_for
from base.roles import APPROVAL, OFF, ON
from base.tenancy.context import use_hub
from base.tenancy.tests.business import A, B, HUB_DB, in_business_a
from base.tests.fake_gateway import gateway, signed
from base.tests.roles import a_role, held_by
from base.tests.test_people import with_pin

__all__ = ["gateway", "in_business_a", "signed"]

pytestmark = HUB_DB

ADD_LINE = "demo.item.add_line"
MANAGE = "demo.manage"


@pytest.fixture
def eva(make_user, client):
    """An employee at the device, with a manager in the business who may approve."""
    make_user("saas:4", host=A.key, role=Membership.Role.MANAGER, first_name="Mario")
    with_pin("saas:4", "1357")
    user = make_user("saas:3", host=A.key, role=Membership.Role.EMPLOYEE, first_name="Eva")
    client.force_login(user)
    return user


def given(user, state: str | None) -> BusinessRole:
    """A role held by ``user`` that sees the items, with ``state`` for what the write asks (``None``: not saved)."""
    role = a_role("Counter", base__view_home=ON, demo__view=ON, **({} if state is None else {"demo__manage": state}))
    held_by(user, role)
    return role


def change(role: BusinessRole, state: str) -> None:
    role.states = {**role.states, MANAGE: state}
    role.save()


def asks(user, scope=A) -> OperationContext:
    return OperationContext(scope=scope, actor=user, permissions=access_for(user, scope), language="en")


class TestTheTools:
    @pytest.mark.parametrize(("state", "offered"), [(ON, True), (APPROVAL, True), (OFF, False), (None, False)])
    def test_are_the_ones_the_role_lets_also_with_approval(self, eva, state, offered):
        given(eva, state)

        assert (ADD_LINE in assistant.tools.catalog(asks(eva))) is offered

    def test_of_an_app_the_role_was_not_saved_with_are_those_of_the_role_it_came_from(self, eva):
        held_by(eva, a_role("Counter", base__view_home=ON, sale__view_sale=ON))

        assert ADD_LINE in assistant.tools.catalog(asks(eva))

    def test_of_an_app_that_is_off_are_none_and_come_back_as_the_role_says(self, eva, monkeypatch):
        role = given(eva, APPROVAL)
        monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"demo"}))
        assert ADD_LINE not in assistant.tools.catalog(asks(eva))
        change(role, OFF)
        monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset())

        assert ADD_LINE not in assistant.tools.catalog(asks(eva))

    def test_of_the_accountancy_firm_are_none_a_manager_may_approve(self, make_user):
        gema = make_user("saas:5", host=A.key, role=Membership.Role.ACCOUNTANT, first_name="Gema")

        assert ADD_LINE not in assistant.tools.catalog(asks(gema))

    def test_of_the_owner_are_every_one_whatever_role_their_row_names(self, make_user):
        olga = make_user("saas:1", host=A.key, role=Membership.Role.OWNER, first_name="Olga")
        given(olga, OFF)

        assert ADD_LINE in assistant.tools.catalog(asks(olga))

    def test_a_no_to_one_permission_takes_no_other_tool_away(self, eva):
        given(eva, OFF)
        basic = {name for name in assistant.tools.catalog(asks(eva)) if name.startswith("sale.")}

        held_by(eva, a_role("Counter too", base__view_home=ON, demo__view=ON, demo__manage=APPROVAL))

        assert basic == {name for name in assistant.tools.catalog(asks(eva)) if name.startswith("sale.")}
        assert "sale.sale.void" in basic

    def test_the_search_of_the_rest_does_not_find_what_the_role_says_no_to(self, eva):
        find = get(assistant.relevance.FIND_TOOLS)
        role = given(eva, APPROVAL)

        def found() -> str:
            return find(asks(eva), find.input(query="add a line to an item")).model_dump_json()

        assert "demo__item__add_line" in found()
        change(role, OFF)
        assert "demo__item__add_line" not in found()

    def test_the_role_of_one_business_says_nothing_in_another(self, eva, hub_b):
        Membership.objects.create(user=eva, host=B.key, role=Membership.Role.EMPLOYEE)
        given(eva, OFF)

        assert ADD_LINE not in assistant.tools.catalog(asks(eva))
        with use_hub(hub_b):
            assert ADD_LINE in assistant.tools.catalog(asks(eva, B))


