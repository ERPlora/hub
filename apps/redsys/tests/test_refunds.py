"""Giving an online payment's money back to its card (REDSYS-F06, REDSYS-F10): a sale refunded in Sales asks Redsys for
what goes back by «Online payment», a voided one for the whole payment, and a payment Sales did not charge for all of it.
The refund is kept with its event in the transaction that decides it, and Redsys is asked once that transaction
committed, outside it; ``0900`` makes it, anything else leaves it pending for a person, and no answer is never asked
again by itself. A sale not paid online asks nothing."""

import logging

import httpx
import pytest
from live.models import OutboxEvent
from live.operations import current_operation

from apps.redsys import events
from apps.redsys.models import Payment, Refund
from apps.redsys.services.refund_sending import send
from apps.sale.models.payment_methods import PaymentMethod
from apps.sale.models.sales import Sale
from base.tenancy.context import current_alias, use_hub

from .conftest import HUB_DB, SECRET, A, B, notice_of, notify, open_check, run, settings_saved, started
from .redsys_rest import answering, asked, door, refused

__all__ = ["door"]

pytestmark = HUB_DB

#: How the waiter charges a check at the till.
BY_CARD = [{"method": "card"}]


@pytest.fixture(autouse=True)
def table_payments():
    settings_saved(table_payments=True)


@pytest.fixture
def committing(django_capture_on_commit_callbacks):
    """Runs ``call`` and what it leaves for after its COMMIT, as the business's transaction would."""

    def run_and_commit(call):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return call()

    return run_and_commit


def paid_online(*prices: int) -> Payment:
    """A payment a phone made for a check with a drink at each of ``prices``, confirmed by Redsys and charged."""
    payment, _order = started(*prices)
    notify(notice_of(payment))
    payment.refresh_from_db()
    assert payment.status == Payment.Status.PAID
    return payment


def tender_of(payment: Payment):
    return Sale.objects.get(pk=payment.sale_id).payments.get()


def refunded(payment: Payment, amount: int, to: str | None = None):
    """``amount`` cents of ``payment``'s sale given back in Sales, by «Online payment» or by the method ``to``."""
    allocation = {"payment_id": str(tender_of(payment).id), "amount": amount}
    if to is not None:
        allocation["to_method_id"] = to
    run("sale.sale.refund", {"sale_id": str(payment.sale_id), "reason": "cold", "allocations": [allocation]})
    return delivered(events.SALE_REFUNDED)


def voided(payment: Payment):
    run("sale.sale.void", {"sale_id": str(payment.sale_id), "reason": "wrong table"})
    return delivered(events.SALE_VOIDED)


def delivered(name: str):
    """Sales' last ``name`` event, handed to Redsys as the relay hands it."""
    event = OutboxEvent.objects.filter(name=name).latest("id")
    return lambda: events.react(A, name, event.payload)


def told(name: str) -> list[dict]:
    return [event.payload for event in OutboxEvent.objects.filter(name=name).order_by("id")]


# ── What Sales gives back asks Redsys for it, once committed ────────────────────────────────────


def test_a_sale_refunded_in_part_asks_redsys_for_what_goes_back_by_online_payment(door, committing):
    payment = paid_online(1050, 1500)
    answer = committing(refunded(payment, 1000))
    refund = Refund.objects.get()
    assert (answer.id, refund.payment_id, refund.amount, refund.reason) == (refund.id, payment.id, 1000, "refunded")
    assert refund.sale_refund_id == Sale.objects.get(pk=payment.sale_id).refunds.get().id
    [call] = door.calls
    assert (asked(call.request)["Ds_Merchant_Order"], asked(call.request)["Ds_Merchant_Amount"]) == (
        payment.order_number, 1000,
    )  # fmt: skip
    assert asked(call.request)["Ds_Merchant_TransactionType"] == 3
    refund.refresh_from_db()
    payment.refresh_from_db()
    assert (refund.status, refund.response_code, payment.status) == ("done", "0900", "partly_refunded")
    said = {"id": str(refund.id), "payment_id": str(payment.id), "amount": 1000}
    assert (told("redsys.refund.requested"), told("redsys.refund.done")) == ([said], [said])


def test_refunded_whole_the_payment_is_returned(door, committing):
    payment = paid_online(1050, 1500)
    committing(refunded(payment, 2550))
    payment.refresh_from_db()
    assert (payment.status, Refund.objects.get().amount) == ("refunded", 2550)


def test_a_voided_sale_gives_the_whole_payment_back(door, committing):
    payment = paid_online(1050, 1500)
    committing(voided(payment))
    refund = Refund.objects.get()
    payment.refresh_from_db()
    assert (refund.amount, refund.reason, refund.sale_refund_id, refund.status) == (2550, "voided", None, "done")
    assert payment.status == "refunded"
    assert asked(door.calls.last.request)["Ds_Merchant_Amount"] == 2550


def test_two_refunds_of_a_sale_are_two_refunds_of_its_payment(door, committing):
    payment = paid_online(1050, 1500)
    committing(refunded(payment, 1000))
    committing(refunded(payment, 1550))
    payment.refresh_from_db()
    assert sorted(Refund.objects.values_list("amount", flat=True)) == [1000, 1550]
    assert (door.call_count, payment.status) == (2, "refunded")


def test_what_goes_back_by_another_method_is_not_asked_of_redsys(door, committing):
    payment = paid_online(1050, 1500)
    cash = PaymentMethod.objects.get(name="Cash")
    answer = committing(refunded(payment, 1000, to=str(cash.id)))
    payment.refresh_from_db()
    assert (answer.id, Refund.objects.exists(), door.called, payment.status) == (None, False, False, "paid")
    assert not told("redsys.refund.requested")


@pytest.mark.parametrize("given_back", [lambda sale: _refund_by_card(sale), lambda sale: _void(sale)])
def test_a_sale_not_paid_online_asks_nothing(door, committing, given_back):
    order = open_check(250)
    sale = run("sale.sale.complete", {"idempotency_key": "till-card-01", "order_id": str(order.id), "payments": BY_CARD})
    answer = committing(given_back(sale))
    assert (answer.id, Refund.objects.exists(), door.called) == (None, False, False)
    assert not PaymentMethod.objects.filter(available_in_pos=False).exists()


def _refund_by_card(sale):
    allocation = {"payment_id": str(sale.payments[0].id), "amount": 250}
    run("sale.sale.refund", {"sale_id": str(sale.id), "reason": "cold", "allocations": [allocation]})
    return delivered(events.SALE_REFUNDED)


def _void(sale):
    run("sale.sale.void", {"sale_id": str(sale.id), "reason": "wrong table"})
    return delivered(events.SALE_VOIDED)


@pytest.mark.parametrize("given_back", [lambda payment: refunded(payment, 1000), voided])
def test_the_same_notice_of_sales_twice_gives_back_once(door, committing, given_back):
    payment = paid_online(1050, 1500)
    again = given_back(payment)
    first, second = committing(again), committing(again)
    assert first.id == second.id == Refund.objects.get().id
    assert door.call_count == 1
    assert len(told("redsys.refund.requested")) == 1


def test_redsys_is_asked_only_after_the_commit_and_outside_any_operation(door, django_capture_on_commit_callbacks):
    payment = paid_online(1050, 1500)
    during = []
    door.mock(side_effect=lambda request: during.append(current_operation.get()) or answering()(request))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        voided(payment)()
        assert not door.called and Refund.objects.get().status == "pending"
    assert during == [None]
    assert Refund.objects.get().status == "done"


# ── What Redsys answers ─────────────────────────────────────────────────────────────────────────


def test_a_refusal_of_redsys_leaves_it_pending_with_its_code(door, committing):
    payment = paid_online(1050, 1500)
    door.mock(side_effect=None, return_value=refused("SIS0057"))
    committing(refunded(payment, 1000))
    refund = Refund.objects.get()
    payment.refresh_from_db()
    assert (refund.status, refund.response_code, payment.status) == ("failed", "SIS0057", "refund_pending")
    assert told("redsys.refund.failed") == [{"id": str(refund.id), "payment_id": str(payment.id), "amount": 1000}]
    assert not told("redsys.refund.done")


def test_without_an_answer_it_is_never_asked_again_by_itself(door, committing):
    payment = paid_online(1050, 1500)
    door.mock(side_effect=httpx.ReadTimeout("no answer in time"))
    again = voided(payment)
    committing(again)
    refund = Refund.objects.get()
    assert (refund.status, refund.response_code, refund.sent_at is not None) == ("failed", "", True)
    committing(lambda: send(A, refund.id))
    committing(again)
    assert door.call_count == 1
    assert Refund.objects.get().status == "failed"


def test_a_payment_sales_did_not_charge_is_asked_back_once_the_notice_commits(door, committing):
    payment, order = started(1050, 1500)
    run("sale.sale.complete", {"idempotency_key": "waiter-card-01", "order_id": str(order.id), "payments": BY_CARD})
    answer = committing(lambda: notify(notice_of(payment)))
    refund = Refund.objects.get()
    payment.refresh_from_db()
    assert answer.status == "refund_pending"
    assert (refund.reason, refund.amount, refund.status, payment.status) == ("rejected", 2550, "done", "refunded")
    assert asked(door.calls.last.request)["Ds_Merchant_Order"] == payment.order_number


def test_the_key_is_never_in_an_event_a_refund_or_a_log(door, committing, caplog):
    caplog.set_level(logging.DEBUG)
    payment = paid_online(1050, 1500)
    committing(refunded(payment, 1000))
    door.mock(side_effect=httpx.ConnectError("unreachable"))
    committing(refunded(payment, 1550))
    kept = [event.payload for event in OutboxEvent.objects.all()]
    kept += list(Refund.objects.values_list("response_code", "resolved_by"))
    assert SECRET not in f"{kept}" and SECRET not in caplog.text
    assert all(SECRET not in call.request.content.decode() for call in door.calls)


# ── Each business its own ───────────────────────────────────────────────────────────────────────


def test_another_business_never_gives_back_a_payment_of_this_one(door, committing, hub_b):
    payment = paid_online(1050, 1500)
    run("sale.sale.void", {"sale_id": str(payment.sale_id), "reason": "wrong table"})
    payload = OutboxEvent.objects.filter(name=events.SALE_VOIDED).latest("id").payload
    with use_hub(hub_b):
        answer = committing(lambda: events.react(B, events.SALE_VOIDED, payload))
        assert (answer.id, Refund.objects.exists()) == (None, False)
    assert (Refund.objects.exists(), door.called) == (False, False)
