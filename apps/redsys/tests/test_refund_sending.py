"""The same refund asked for twice, or twice at once, each in its own session with real row locks (REDSYS-F06,
REDSYS-F10, REDSYS-F11): Redsys is asked for it once. Its ask is taken from ``pending`` in one statement, so whoever
comes second finds it taken; and Sales' same notice twice meets the payment's locked row and gives back once. Redsys is
asked with no transaction open."""

import uuid

import pytest
from django.db import connections
from django.utils import timezone
from live.context import system_context
from live.errors import Conflict
from live.operations import atomic

from apps.redsys import events
from apps.redsys.models import Payment, Refund
from apps.redsys.services.refund_sending import send
from base.tenancy.context import current_alias
from base.tenancy.tests.concurrency import at_once, in_a_thread, waits_for_this_session

from .conftest import HUB_DB_COMMITTED, A, make_payment, make_refund, run, settings_saved
from .redsys_rest import answering, door

__all__ = ["door"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]


@pytest.fixture(autouse=True)
def details():
    settings_saved()


@pytest.fixture
def owed():
    """5,00 € of a charged payment to give back, not asked for yet."""
    payment = make_payment(status=Payment.Status.REFUND_PENDING)
    return make_refund(payment)


def test_the_same_refund_sent_twice_at_once_asks_redsys_once(owed, door):
    at_once(lambda: send(A, owed.id), lambda: send(A, owed.id))
    owed.refresh_from_db()
    assert (door.call_count, owed.status) == (1, "done")


def test_a_send_that_meets_the_same_refund_being_taken_waits_and_asks_nothing(owed, door):
    outcome: list = [None]
    second = in_a_thread(lambda: send(A, owed.id), outcome)
    with atomic():
        # Another send takes it in this session and has not ended yet.
        Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.SENDING)
        held = waits_for_this_session(second)
    second.join(30)
    assert held
    assert not isinstance(outcome[0], Exception), outcome[0]
    assert not door.called
    assert Refund.objects.get().status == "sending"


@pytest.mark.parametrize("sale_refund", [True, False], ids=["refunded", "voided"])
def test_sales_same_notice_meeting_the_one_being_decided_waits_and_gives_back_once(door, sale_refund):
    payment = make_payment(status=Payment.Status.PAID, sale_id=uuid.uuid7())
    refund_id = "0190a4c8-0000-7000-8000-00000000000a"
    name, payload = (
        (events.SALE_REFUNDED, {"sale_id": str(payment.sale_id), "refund_id": refund_id,
                                "payments": [{"method_id": online(), "amount": 500}]})
        if sale_refund
        else (events.SALE_VOIDED, {"sale_id": str(payment.sale_id)})
    )  # fmt: skip
    outcome: list = [None]
    again = in_a_thread(lambda: events.react(A, name, payload), outcome)
    with atomic():
        # The same notice, being decided in this session: its payment's row is locked, and its refund kept.
        Payment.objects.select_for_update().get(pk=payment.pk)
        reason = Refund.Reason.REFUNDED if sale_refund else Refund.Reason.VOIDED
        make_refund(payment, reason=reason, sale_refund_id=refund_id if sale_refund else None)
        held = waits_for_this_session(again)
    again.join(30)
    assert held
    assert not isinstance(outcome[0], Exception), outcome[0]
    assert Refund.objects.count() == 1
    assert outcome[0].id == Refund.objects.get().id


def test_redsys_is_asked_with_no_transaction_open(owed, door):
    open_ones = []
    door.mock(side_effect=lambda request: open_ones.append(connections[current_alias()].in_atomic_block) or answering()(request))
    send(A, owed.id)
    assert open_ones == [False]


def test_two_retries_at_once_ask_redsys_once(owed, door):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.FAILED)

    def retry():
        return run("redsys.refund.retry", {"id": str(owed.payment_id)})

    at_once(retry, retry)
    assert (door.call_count, Refund.objects.get().status) == (1, "done")


@pytest.mark.parametrize("name", ["redsys.refund.retry", "redsys.refund.mark_done"])
def test_a_decision_that_meets_the_same_payment_being_decided_waits_and_settles_nothing(owed, door, name):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.FAILED)
    outcome: list = [None]
    second = in_a_thread(lambda: run(name, {"id": str(owed.payment_id)}), outcome)
    with atomic():
        # Another person retries it in this session and has not ended yet: its payment's row is locked.
        Payment.objects.select_for_update().get(pk=owed.payment_id)
        Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.PENDING, sent_at=timezone.now())
        held = waits_for_this_session(second)
    second.join(30)
    assert held
    assert isinstance(outcome[0], Conflict), outcome[0]
    assert outcome[0].code == "redsys.refund_settled"
    assert not door.called
    assert Refund.objects.get().status == "pending"


def test_redsys_answer_that_meets_its_payment_being_decided_waits_and_leaves_what_the_person_decided(owed):
    Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.SENDING)
    outcome: list = [None]
    unanswered = {"id": str(owed.id), "code": "", "done": False}
    late = in_a_thread(lambda: run("redsys.refund.record", unanswered, system_context(A)), outcome)
    with atomic():
        # A person marks it returned in this session and has not ended yet: its payment's row is locked.
        Payment.objects.select_for_update().get(pk=owed.payment_id)
        held = waits_for_this_session(late)
        Refund.objects.filter(pk=owed.pk).update(status=Refund.Status.DONE)
    late.join(30)
    assert held
    assert not isinstance(outcome[0], Exception), outcome[0]
    assert (outcome[0].status, Refund.objects.get().status) == ("done", "done")


def online() -> str:
    """The id of the business's «Online payment», as the charge makes it."""
    return str(run("sale.payment_method.ensure_online", {}, system_context(A)).id)
