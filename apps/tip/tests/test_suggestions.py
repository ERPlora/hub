"""The suggestions the charge sheet proposes (TIP-F02): with tips on, the three of the payment method chosen, each with the
tip it comes to on the check's total before discounts (a percentage rounded to the unit of the money, half up), which
one comes chosen and whether another amount is allowed; with tips off, nothing to propose."""

import pytest
from live.context import OperationContext
from live.errors import PermissionDenied
from live.operations import registry

from apps.sale.models.payment_methods import PaymentMethod
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, as_user, ctx_for, member, run

pytestmark = HUB_DB


def method(kind: str) -> PaymentMethod:
    return PaymentMethod.objects.get(type=kind, is_active=True)


def suggested(kind: str = "card", total: int = 1000, ctx=None, **more):
    return run("tip.suggestion.get", {"method_id": str(method(kind).id), "total": total, **more}, ctx)


def tips_on(ctx=None, **more):
    run("tip.settings.update", {"enabled": True, **more}, ctx)


def test_with_tips_off_there_is_nothing_to_propose():
    read = suggested()
    assert (read.enabled, read.suggestions) == (False, [])


def test_with_tips_on_the_factory_ones_come_as_the_tip_they_make_on_the_total():
    tips_on()
    read = suggested(total=1234)
    assert (read.enabled, read.allow_custom, read.preselected) == (True, True, 0)
    assert [(s.percent, s.amount) for s in read.suggestions] == [(3, 37), (5, 62), (10, 123)]


def test_a_percentage_is_rounded_to_the_unit_of_the_money_half_up():
    tips_on()
    assert [s.amount for s in suggested(total=50).suggestions] == [2, 3, 5]


def test_an_amount_is_the_same_whatever_the_total_and_each_method_has_its_own():
    mine = [{"percent": None, "amount": 100}, {"percent": 5, "amount": None}, {"percent": None, "amount": 500}]
    tips_on(methods=[{"method_id": str(method("card").id), "suggestions": mine}], preselected=2, allow_custom=False)
    card = suggested("card", total=2000)
    assert [(s.percent, s.amount) for s in card.suggestions] == [(None, 100), (5, 100), (None, 500)]
    assert (card.preselected, card.allow_custom) == (2, False)
    assert [s.amount for s in suggested("cash", total=2000).suggestions] == [60, 100, 200]


def test_whoever_records_tips_reads_them_and_nobody_else():
    assert registry["tip.suggestion.get"].permission == "tip.add_tip"
    assert suggested(ctx=ctx_for("hub_employee")).enabled is False
    with pytest.raises(PermissionDenied):
        suggested(ctx=OperationContext(scope=A, actor="viewer", permissions=frozenset({"tip.view_tip"})))


def test_each_business_proposes_its_own(hub_b):
    tips_on()
    with use_hub(hub_b):
        assert suggested(ctx=ctx_for(scope=B)).enabled is False
    assert suggested().enabled is True


# Who the tip is for


def test_the_tip_is_for_whoever_serves_the_check():
    tips_on()
    bea = member("Bea")
    assert suggested(staff_id=str(bea.id)).member_name == "Bea Ruiz"


def test_left_on_me_the_tip_is_for_the_caller_s_own_record_of_the_team(make_user):
    tips_on()
    user = make_user("bea", role="hub_employee")
    run("staff.member.update", {"id": str(member("Bea").id), "user_id": str(user.person.pk)})
    assert suggested(ctx=as_user(user)).member_name == "Bea Ruiz"


def test_left_on_me_without_a_record_of_the_team_the_tip_is_unassigned(make_user):
    tips_on()
    member("Bea")
    assert suggested(ctx=as_user(make_user("eva", role="hub_employee"))).member_name == ""


def test_with_tips_off_it_is_for_nobody():
    assert suggested(staff_id=str(member("Bea").id)).member_name == ""


def test_someone_who_left_the_business_is_nobody_as_the_tip_is_recorded():
    tips_on()
    bea = member("Bea")
    run("staff.member.terminate", {"id": str(bea.id)})
    assert suggested(staff_id=str(bea.id)).member_name == ""


def test_someone_of_another_business_is_nobody_here(hub_b):
    tips_on()
    with use_hub(hub_b):
        tips_on(ctx_for(scope=B))
        ana = run("staff.member.create", {"first_name": "Ana", "last_name": "Gil"}, ctx_for(scope=B))
        assert suggested(ctx=ctx_for(scope=B), staff_id=str(ana.id)).member_name == "Ana Gil"
    assert suggested(staff_id=str(ana.id)).member_name == ""


def steps_at_the_charge(ctx=None) -> list[str]:
    return [step.key for step in run("sale.checkout.steps", {}, ctx).steps]


def test_the_tip_row_comes_to_the_charge_only_once_the_settings_ask_for_a_tip():
    """Off from the factory, the charge sheet has no «Tip» row at all, not even one that goes away (SALE-F39)."""
    assert steps_at_the_charge() == []
    tips_on()
    assert steps_at_the_charge() == ["tip.tip"]
    assert steps_at_the_charge(ctx_for("hub_employee")) == ["tip.tip"]
