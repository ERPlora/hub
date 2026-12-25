"""The same tip or the same payout sent several times at once, as a device that insists without waiting for its answer:
real sessions in threads, real row locks. The money moves once, and every try hears of the same record."""

import pytest
from live.models import OutboxEvent
from live.operations import get

from apps.cash_register.models import Movement
from apps.tip.models import Payout, Tip
from base.tenancy.tests.business import factory_data
from base.tenancy.tests.concurrency import at_once, plan_with_room

from .conftest import CARD, HUB_DB_COMMITTED, add_tip, charge, coffee, ctx_for, member, open_session, with_cash

__all__ = ["coffee", "factory_data", "plan_with_room"]

#: Several sessions of the business at once, each committing: its plan has room for them all.
pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]
KEY = "attempt-0190c5a0-0009"


def sent_three_times_at_once(name: str, data: dict) -> list:
    operation = get(name)

    def send():
        return operation(ctx_for(), operation.input.model_validate({**data, "attempt_key": KEY}))

    results = at_once(send, send, send)
    assert not [result for result in results if isinstance(result, Exception)], results
    return results


def lines(kind: str) -> list[int]:
    return list(Movement.objects.filter(app="tip", type=kind).values_list("amount", flat=True))


def test_the_same_cash_to_the_pool_sent_three_times_at_once_enters_the_drawer_once():
    with_cash()
    open_session()
    results = sent_three_times_at_once("tip.tip.add", {"pool": True, "amount": 1200})
    assert {result.id for result in results} == {Tip.objects.get().id}
    assert lines("in") == [1200]
    assert OutboxEvent.objects.filter(name="tip.tip.added").count() == 1


def test_the_same_payout_sent_three_times_at_once_pays_once_and_leaves_the_drawer_once(coffee):
    open_session()
    ana = member("Ana")
    add_tip(600, "card", sale_id=str(charge("10", payments=CARD, staff_id=str(ana.id)).id))
    results = sent_three_times_at_once("tip.payout.add", {"member_id": str(ana.id), "amount": 200})
    assert {(result.id, result.pending) for result in results} == {(Payout.objects.get().id, 400)}
    assert lines("out") == [200]
    assert OutboxEvent.objects.filter(name="tip.payout.paid").count() == 1
