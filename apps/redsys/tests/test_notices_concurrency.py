"""Redsys's notices meeting at once, each in its own session with real row locks (REDSYS-F05, REDSYS-F06): the same
notice twice decides once, as the payment's row is locked; two phones of a table confirmed at once charge the check
once, and the other payment is given back."""

from uuid import UUID

import pytest
from live.models import OutboxEvent
from live.operations import atomic

from apps.redsys.models import Payment, Refund
from apps.sale.models.sales import Sale
from base.tenancy.tests.concurrency import at_once, in_a_thread, waits_for_this_session

from .conftest import HUB_DB_COMMITTED, notice_of, notify, open_check, paying, run, settings_saved, started

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]


@pytest.fixture(autouse=True)
def table_payments():
    settings_saved(table_payments=True)


def test_the_same_notice_twice_at_once_charges_once():
    payment, _order = started(1050, 1500)
    fields = notice_of(payment)
    answers = at_once(lambda: notify(fields), lambda: notify(fields))
    assert [answer.status for answer in answers] == ["paid", "paid"], answers
    assert Sale.objects.count() == 1
    assert OutboxEvent.objects.filter(name="redsys.payment.paid").count() == 1


def test_a_notice_that_meets_the_same_one_being_decided_waits_for_it_and_charges_nothing():
    payment, _order = started(1050)
    fields = notice_of(payment)
    outcome: list = [None]
    again = in_a_thread(lambda: notify(fields), outcome)
    with atomic():
        # The same notice, being decided in this session: its payment's row is locked, and it ends paid.
        Payment.objects.select_for_update().get(pk=payment.pk)
        held = waits_for_this_session(again)
        Payment.objects.filter(pk=payment.pk).update(status=Payment.Status.PAID)
    again.join(30)
    assert held
    assert not isinstance(outcome[0], Exception), outcome[0]
    assert outcome[0].status == "paid"
    assert not Sale.objects.exists() and not OutboxEvent.objects.filter(name="redsys.payment.paid").exists()


def test_the_same_notice_of_a_check_charged_meanwhile_twice_at_once_gives_back_once():
    payment, order = started(1050)
    run("sale.sale.complete", {"idempotency_key": "waiter-card-03", "order_id": str(order.id), "payments": [{"method": "card"}]})
    fields = notice_of(payment)
    answers = at_once(lambda: notify(fields), lambda: notify(fields))
    assert [answer.status for answer in answers] == ["refund_pending", "refund_pending"], answers
    assert Refund.objects.count() == 1
    assert OutboxEvent.objects.filter(name="redsys.refund.requested").count() == 1


def test_two_phones_of_a_table_confirmed_at_once_charge_it_once_and_give_the_other_back():
    order = open_check(1050)
    first, second = paying(order), paying(order)
    answers = at_once(lambda: notify(notice_of(first)), lambda: notify(notice_of(second)))
    assert sorted(answer.status for answer in answers) == ["paid", "refund_pending"], answers
    assert (Sale.objects.count(), Refund.objects.count()) == (1, 1)
    charged, refunded = UUID(Sale.objects.get().idempotency_key), Refund.objects.get().payment_id
    assert {charged, refunded} == {first.id, second.id}
