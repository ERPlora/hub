"""The tip of a sale charged once the split of its day is approved (TIP-F02, TIP-F11): the customer has already paid it,
so it is always kept. It stays out of what was fixed, pending to pay to whoever served, until the day is reopened."""

import pytest
from live.errors import Conflict

from apps.tip.models import Tip

from .conftest import CARD, HUB_DB, add_tip, charge, ctx_for, member, run
from .test_payouts import owed, pay, pending
from .test_policy import team
from .test_pools import EVERYONE, pool_of, reopen, settle, shares

__all__ = ["team"]

pytestmark = HUB_DB


@pytest.fixture
def approved(team):
    """Today's split approved, with 900 shared: 360 Ana, 360 Bea and 180 Carlos."""
    run("tip.rule.create", EVERYONE)
    settle()
    return team


def late_tip(person=None, amount: int = 200):
    """A tip the till records, as an employee, on a sale charged now that ``person`` served."""
    served = {"staff_id": str(person.id)} if person else {}
    sale = charge(payments=CARD, **served)
    return add_tip(amount, "card", ctx_for("hub_employee"), sale_id=str(sale.id), attempt_key=f"late-{sale.id}:1")


def test_the_tip_of_a_sale_is_kept_and_owed_to_whoever_served_and_what_was_fixed_stays(approved):
    fixed = shares(pool_of())
    tip = late_tip(approved["ana"])
    assert (tip.member_id, tip.amount, tip.status) == (approved["ana"].id, 200, "active")
    assert shares(pool_of()) == fixed
    assert owed(pending()) == [("Ana Ruiz", 560, 0, 560), ("Bea Ruiz", 360, 0, 360), ("Carlos Ruiz", 180, 0, 180)]


def test_it_is_kept_and_paid_with_the_day_already_paid_too(approved):
    pay(approved["ana"], way="other")
    late_tip(approved["ana"])
    assert owed(pending(approved["ana"].id)) == [("Ana Ruiz", 560, 360, 200)]
    assert pay(approved["ana"], way="other").pending == 0


def test_reopening_the_day_takes_it_into_the_split(approved):
    late_tip(approved["ana"], 100)
    reopen()
    assert owed(pending()) == []
    assert shares(settle()) == [
        ("Ana Ruiz", 700, 0, 700, 400, 400),
        ("Bea Ruiz", 0, 0, 0, 400, 400),
        ("Carlos Ruiz", 0, 0, 0, 200, 200),
    ]
    assert owed(pending(approved["ana"].id)) == [("Ana Ruiz", 400, 0, 400)]


def test_a_day_whose_late_tip_was_paid_out_is_not_reopened(approved):
    """Dani did not work under the split: only the late tip was theirs, and it is already paid."""
    dani = member("Dani")
    late_tip(dani)
    assert pool_of().paid is False
    pay(dani, way="other")
    assert pool_of().paid is True
    with pytest.raises(Conflict) as refused:
        reopen()
    assert refused.value.code == "tip.day_paid"


def test_a_payout_made_before_the_late_tip_does_not_stop_reopening(approved):
    dani = member("Dani")
    paid = late_tip(dani)
    pay(dani, way="other")
    run("tip.tip.void", {"id": str(paid.id), "reason": "It was of another sale"})
    late_tip(dani)
    assert pool_of().paid is False
    assert reopen().settled is False


def test_one_of_nobody_waits_unassigned_and_is_owed_once_it_is_given_to_someone(approved):
    tip = late_tip()
    assert tip.member_id is None
    assert pending().pending == 900
    run("tip.tip.update", {"id": str(tip.id), "member_id": str(approved["bea"].id), "reason": "She served it"})
    assert owed(pending(approved["bea"].id)) == [("Bea Ruiz", 560, 0, 560)]


def test_it_still_changes_while_those_of_the_split_do_not(approved):
    tip = late_tip(approved["ana"])
    run("tip.tip.update", {"id": str(tip.id), "amount": 150, "reason": "typo"})
    assert owed(pending(approved["ana"].id)) == [("Ana Ruiz", 510, 0, 510)]
    run("tip.tip.void", {"id": str(tip.id), "reason": "typo"})
    assert owed(pending(approved["ana"].id)) == [("Ana Ruiz", 360, 0, 360)]
    with pytest.raises(Conflict) as refused:
        run("tip.tip.void", {"id": str(Tip.objects.get(amount=600).id), "reason": "typo"})
    assert refused.value.code == "tip.day_settled"


def test_the_jar_waits_for_the_day_to_be_reopened_and_with_the_day_paid_nobody_is_told_to_reopen_it(approved):
    def refused(name: str, data: dict) -> tuple[str, str]:
        with pytest.raises(Conflict) as conflict:
            run(name, data)
        return conflict.value.code, str(conflict.value)

    jar = ("tip.tip.add", {"amount": 500, "pool": True})
    change = ("tip.tip.update", {"id": str(Tip.objects.get(amount=600).id), "amount": 700, "reason": "typo"})
    assert refused(*jar) == ("tip.day_settled", "That day is already distributed: reopen it to add tips.")
    pay(approved["carlos"], way="other")
    paid = ("tip.day_paid", "That day already has tips paid out.")
    assert (refused(*jar), refused(*change)) == (paid, paid)
