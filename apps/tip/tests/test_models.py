"""The tip, the settings, the split's rules and the declarations of cash tips: what the database itself refuses."""

import datetime as dt
import uuid

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.sale.models.payment_methods import PaymentMethod
from apps.staff.models import Member, Role
from apps.tip.models import Declaration, Payout, Pool, PoolShare, Rule, RuleRole, RuleTipOut, Settings, Tip

from .conftest import HUB_DB

pytestmark = HUB_DB


def cash():
    return PaymentMethod.objects.filter(type="cash", is_active=True).first()


def a_tip(**fields):
    method = cash()
    return Tip.objects.create(
        **{"method": method, "method_name": method.name, "method_type": method.type, "amount": 100, **fields}
    )


def test_its_key_is_a_uuid7():
    assert a_tip().pk.version == 7


def test_a_tip_is_never_zero_nor_negative():
    with pytest.raises(IntegrityError), atomic():
        a_tip(amount=0)


def test_an_attempt_records_one_tip_only():
    a_tip(attempt_key="charge-0001:1")
    with pytest.raises(IntegrityError), atomic():
        a_tip(attempt_key="charge-0001:1")
    a_tip(), a_tip()  # without an attempt key, as many as recorded


def test_there_is_one_row_of_settings_at_most():
    Settings.objects.create()
    with pytest.raises(IntegrityError), atomic():
        Settings.objects.create()


def test_a_tip_reads_as_its_payment_method_and_amount():
    assert str(a_tip()) == f"{cash().name} 100"


# The split


def a_rule(name: str = "Floor pool", **fields):
    return Rule.objects.create(name=name, **fields)


def a_role(name: str):
    return Role.objects.create(name=name)


def test_two_rules_never_share_a_name_whatever_its_case():
    a_rule("Floor pool")
    with pytest.raises(IntegrityError), atomic():
        a_rule("floor POOL")


def test_a_role_is_in_the_pool_of_one_rule_only():
    waiter = a_role("Waiter")
    RuleRole.objects.create(rule=a_rule("Floor"), role=waiter, points=1)
    with pytest.raises(IntegrityError), atomic():
        RuleRole.objects.create(rule=a_rule("Bar"), role=waiter, points=1)


def test_a_tip_out_goes_to_another_role_and_gives_some_of_it():
    rule, waiter, kitchen = a_rule(), a_role("Waiter"), a_role("Kitchen")
    with pytest.raises(IntegrityError), atomic():
        RuleTipOut.objects.create(rule=rule, from_role=waiter, to_role=waiter, percent=2)
    with pytest.raises(IntegrityError), atomic():
        RuleTipOut.objects.create(rule=rule, from_role=waiter, to_role=kitchen, percent=0)
    with pytest.raises(IntegrityError), atomic():
        RuleTipOut.objects.create(rule=rule, from_role=waiter, to_role=kitchen, percent=101)
    assert RuleTipOut.objects.create(rule=rule, from_role=waiter, to_role=kitchen, percent=2).base == "sales"


def test_deleting_a_rule_takes_its_roles_and_tip_outs_with_it():
    rule, waiter, kitchen = a_rule(), a_role("Waiter"), a_role("Kitchen")
    RuleRole.objects.create(rule=rule, role=waiter, points=1)
    RuleTipOut.objects.create(rule=rule, from_role=waiter, to_role=kitchen, percent=2)
    rule.delete()
    assert (RuleRole.objects.count(), RuleTipOut.objects.count()) == (0, 0)


def test_a_working_day_has_one_declaration_of_cash_tips():
    bea = Member.objects.create(first_name="Bea", last_name="Ruiz")
    shift = uuid.uuid4()
    first = Declaration.objects.create(member=bea, day=dt.date(2026, 12, 1), shift_id=shift, amount=0)
    assert first.pk.version == 7
    with pytest.raises(IntegrityError), atomic():
        Declaration.objects.create(member=bea, day=dt.date(2026, 12, 1), shift_id=shift, amount=500)


# Approved days and payouts


def test_a_day_is_approved_once_with_one_share_per_person():
    day = dt.date(2026, 12, 1)
    pool = Pool.objects.create(day=day, tips=900, declared=0, unassigned=0)
    with pytest.raises(IntegrityError), atomic():
        Pool.objects.create(day=day, tips=0, declared=0, unassigned=0)
    bea = Member.objects.create(first_name="Bea", last_name="Ruiz")
    share = {"tips": 0, "declared": 0, "gives": 0, "receives": 450, "total": 450}
    PoolShare.objects.create(pool=pool, member=bea, **share)
    with pytest.raises(IntegrityError), atomic():
        PoolShare.objects.create(pool=pool, member=bea, **share)


def test_a_payout_pays_something():
    bea = Member.objects.create(first_name="Bea", last_name="Ruiz")
    assert Payout.objects.create(member=bea, amount=1, way=Payout.Way.OTHER).pk.version == 7
    with pytest.raises(IntegrityError), atomic():
        Payout.objects.create(member=bea, amount=0, way=Payout.Way.OTHER)
