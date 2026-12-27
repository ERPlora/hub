"""A write of Services sent twice by the same attempt (SERVICE-F01, F18, F21): the answer of the first was lost on its
way, and the window sends it again with its key. The retry gets what the first made and makes nothing else."""

import pytest
from live.errors import Conflict

from apps.sale.models.voucher_sessions import VoucherSession
from apps.service.models.catalog import Service
from apps.service.models.grants import GrantAdjustment, Redemption
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, events, make_customer, make_grant, make_member, make_package, make_service, run

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"


def voucher(tax, sessions: int = 5):
    return make_grant(make_package("Bono", [make_service("Cut", tax=tax)], max_uses=sessions), make_customer())


def spend(grant, **more):
    return run("service.grant.redeem", {"id": str(grant.id), **more}, role="hub_employee")


def adjust(grant, **more):
    return run("service.grant.adjust", {"id": str(grant.id), "uses_delta": 1, "reason": "courtesy", **more})


def test_a_session_spent_again_by_the_same_attempt_is_spent_once(tax):
    grant = voucher(tax)
    ana = make_member("Ana")
    first, again = sent_twice("service.grant.redeem", lambda **key: spend(grant, member_id=str(ana.id), **key), KEY)
    assert (again.id, again.remaining, again.member_name) == (first.id, 4, "Ana López")
    assert Redemption.objects.count() == 1
    assert VoucherSession.objects.count() == 1
    assert events().count("service.grant.redeemed") == 1


def test_the_last_session_spent_again_gets_the_session_and_no_refusal(tax):
    grant = voucher(tax, sessions=1)
    first = spend(grant, attempt_key=KEY)
    again = spend(grant, attempt_key=KEY)
    assert (again.id, again.remaining) == (first.id, 0)


def test_a_session_without_a_key_or_with_another_is_another_session(tax):
    grant = voucher(tax)
    spend(grant, attempt_key=KEY)
    spend(grant, attempt_key=f"{KEY}-other")
    spend(grant)
    assert Redemption.objects.count() == 3


def test_the_session_key_with_other_content_is_refused_and_spends_nothing(tax):
    grant = voucher(tax)
    spend(grant, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        spend(grant, attempt_key=KEY, note="Friday")
    assert refused.value.code == "service.attempt_key_reused"
    assert refused.value.message == (
        "This session was already spent, as it was before your latest changes: it is in the voucher's movements. "
        "Spending again spends another one."
    )
    assert Redemption.objects.count() == 1


def test_an_adjustment_made_again_by_the_same_attempt_is_made_once(tax):
    grant = voucher(tax)
    first, again = sent_twice("service.grant.adjust", lambda **key: adjust(grant, **key), KEY)
    assert (first.remaining, again.remaining) == (6, 6)
    assert GrantAdjustment.objects.count() == 1
    assert events().count("service.grant.adjusted") == 1


def test_sessions_taken_again_by_the_same_attempt_are_taken_once_and_not_refused(tax):
    grant = voucher(tax, sessions=2)
    adjust(grant, uses_delta=-2, attempt_key=KEY)
    again = adjust(grant, uses_delta=-2, attempt_key=KEY)
    assert again.remaining == 0
    assert GrantAdjustment.objects.count() == 1


def test_the_adjustment_key_with_other_content_is_refused_and_moves_nothing(tax):
    grant = voucher(tax)
    adjust(grant, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        adjust(grant, uses_delta=2, attempt_key=KEY)
    assert refused.value.code == "service.attempt_key_reused"
    assert refused.value.message == (
        "This adjustment was already made, as it was before your latest changes: it is in the voucher's movements. "
        "Adjusting again makes another one."
    )
    assert GrantAdjustment.objects.count() == 1


def create(tax, **more):
    return run("service.service.create", {"name": "Beard", "price": 1200, "tax_category_key": tax.key, **more})


def test_a_service_created_again_by_the_same_attempt_is_created_once(tax):
    first, again = sent_twice("service.service.create", lambda **key: create(tax, **key), KEY)
    assert (again.id, again.name, again.price) == (first.id, "Beard", 1200)
    assert Service.objects.count() == 1
    assert events().count("service.service.created") == 1


def test_a_service_created_again_is_the_one_made_even_if_its_tax_category_was_turned_off_since(tax):
    first = create(tax, attempt_key=KEY)
    type(tax).objects.filter(pk=tax.pk).update(is_active=False)
    assert create(tax, attempt_key=KEY).id == first.id


def test_a_service_without_a_key_or_with_another_is_another_service(tax):
    create(tax, attempt_key=KEY)
    create(tax, attempt_key=f"{KEY}-other")
    create(tax)
    assert Service.objects.count() == 3


def test_the_service_key_with_other_content_is_refused_naming_the_service_made(tax):
    create(tax, attempt_key=KEY)
    with pytest.raises(Conflict) as refused:
        create(tax, attempt_key=KEY, price=1500)
    assert refused.value.code == "service.attempt_key_reused"
    assert refused.value.message == (
        "The service Beard was already created, as it was before your latest changes. Find it in Services: creating "
        "again creates another one."
    )
    assert Service.objects.count() == 1
