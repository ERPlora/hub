"""A tip or a payout sent twice by the same attempt (TIP-F03, F04, F05, F12): the answer of the first was lost on its way,
and the window sends it again with its key. The retry gets what the first recorded and moves no more money."""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.cash_register.models import Movement
from apps.tip.models import Payout, Tip
from base.tests.sent_twice import sent_twice

from .conftest import CARD, HUB_DB, add_tip, charge, open_session, run, with_cash
from .test_policy import team

__all__ = ["team"]

pytestmark = HUB_DB
KEY = "attempt-0190c5a0-0001"

TIP_REUSED = "This tip was already recorded, as it was before your latest changes. Saving again records another one."
PAYOUT_REUSED = (
    "These tips were already paid, as they were before your latest changes. Paying again makes another payment."
)


def to_the_pool(amount: int = 1200, **more):
    return run("tip.tip.add", {"pool": True, "amount": amount, **more})


def pay(person, **more):
    return run("tip.payout.add", {"member_id": str(person.id), "amount": 200, **more})


def paid_out() -> list[int]:
    return list(Movement.objects.filter(app="tip", type="out").values_list("amount", flat=True))


def recorded(name: str) -> int:
    return OutboxEvent.objects.filter(name=name).count()


def test_cash_put_in_the_pool_again_by_the_same_attempt_enters_the_drawer_once():
    with_cash()
    open_session()
    first, again = sent_twice("tip.tip.add", to_the_pool, KEY)
    assert (again.id, again.amount) == (first.id, 1200)
    assert Tip.objects.count() == 1
    assert list(Movement.objects.filter(app="tip").values_list("amount", flat=True)) == [1200]
    assert recorded("tip.tip.added") == 1


def test_cash_put_in_the_pool_again_once_the_drawer_was_closed_is_the_one_recorded():
    with_cash()
    session = open_session()
    first = to_the_pool(attempt_key=KEY)
    run("cash_register.session.close", {"session_id": str(session.id), "closing_balance": 11200})
    assert to_the_pool(attempt_key=KEY).id == first.id


def test_a_tip_without_a_key_or_with_another_is_another_tip():
    with_cash()
    open_session()
    to_the_pool(attempt_key=KEY)
    to_the_pool(attempt_key=f"{KEY}-other")
    to_the_pool()
    assert Tip.objects.count() == 3


def test_the_key_of_a_tip_with_other_content_is_refused_and_records_nothing(coffee):
    open_session()
    sale = charge(payments=CARD)
    add_tip(150, "card", sale=sale.number, attempt_key=KEY)
    for changed in ({"amount": 200, "method": "card"}, {"amount": 150, "method": "cash"}):
        with pytest.raises(Conflict) as refused:
            run("tip.tip.add", {"sale": sale.number, "attempt_key": KEY, **changed})
        assert (refused.value.code, refused.value.message) == ("tip.attempt_key_reused", TIP_REUSED)
    assert Tip.objects.count() == 1


def test_a_part_paid_again_by_the_same_attempt_leaves_the_drawer_once(team):
    first, again = sent_twice("tip.payout.add", lambda **key: pay(team["ana"], **key), KEY)
    assert (first.pending, again.id, again.amount, again.pending) == (400, first.id, 200, 400)
    assert again.session_id == first.session_id
    assert Payout.objects.count() == 1
    assert paid_out() == [200]
    assert recorded("tip.payout.paid") == 1


def test_all_that_was_pending_paid_again_is_the_payout_made_and_not_more_than_is_pending(team):
    first = pay(team["ana"], amount=None, attempt_key=KEY)
    again = pay(team["ana"], amount=None, attempt_key=KEY)
    assert (again.id, again.amount, again.pending) == (first.id, 600, 0)
    assert paid_out() == [600]


def test_a_payout_without_a_key_or_with_another_is_another_payout(team):
    pay(team["ana"], attempt_key=KEY)
    pay(team["ana"], attempt_key=f"{KEY}-other")
    assert pay(team["ana"]).pending == 0
    assert paid_out() == [200, 200, 200]


def test_the_key_of_a_payout_with_other_content_is_refused_and_pays_nothing(team):
    pay(team["ana"], attempt_key=KEY)
    for changed in ({"amount": 300}, {"way": "other"}):
        with pytest.raises(Conflict) as refused:
            pay(team["ana"], attempt_key=KEY, **changed)
        assert (refused.value.code, refused.value.message) == ("tip.attempt_key_reused", PAYOUT_REUSED)
    assert Payout.objects.count() == 1
    assert paid_out() == [200]
