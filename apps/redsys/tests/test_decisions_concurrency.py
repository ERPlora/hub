"""A person's decision and the receipt's print meeting another at once, each in its own session with real row locks
(REDSYS-F07, REDSYS-F09): the payment's row is locked, so a payment is charged once and its receipt is the original
once."""

import pytest
from live.models import OutboxEvent
from live.operations import atomic

from apps.printing.models import PrintJob
from apps.redsys.models import Payment
from apps.sale.models.sales import Sale
from apps.verifactu.tests.conftest import ISSUER
from base.tenancy.tests.concurrency import at_once, in_a_thread, waits_for_this_session

from .conftest import HUB_DB_COMMITTED, notice_of, notify, run, settings_saved, started

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room")]

DECIDED = "redsys.payment_decided"


@pytest.fixture(autouse=True)
def table_payments():
    settings_saved(table_payments=True)
    run("invoice.issuer.update", ISSUER)


def decided(name: str, payment: Payment):
    return run(f"redsys.payment.{name}", {"id": str(payment.id)})


def refused_as_decided(outcome) -> bool:
    return getattr(outcome, "code", None) == DECIDED


def test_marked_as_paid_twice_at_once_charges_once():
    payment, _order = started(1050)
    answers = at_once(lambda: decided("mark_paid", payment), lambda: decided("mark_paid", payment))
    assert sorted(refused_as_decided(answer) for answer in answers) == [False, True], answers
    assert Sale.objects.count() == 1
    assert OutboxEvent.objects.filter(name="redsys.payment.paid").count() == 1


def test_marked_as_paid_and_as_not_paid_at_once_is_decided_once():
    payment, _order = started(1050)
    answers = at_once(lambda: decided("mark_paid", payment), lambda: decided("mark_not_paid", payment))
    assert sorted(refused_as_decided(answer) for answer in answers) == [False, True], answers
    payment.refresh_from_db()
    assert (payment.status, Sale.objects.count()) in {("paid", 1), ("not_paid", 0)}


def test_marked_as_paid_while_the_same_payment_is_being_decided_waits_and_charges_nothing():
    payment, _order = started(1050)
    outcome: list = [None]
    marking = in_a_thread(lambda: decided("mark_paid", payment), outcome)
    with atomic():
        # Redsys's confirmation of the same payment, being decided in this session: its row is locked, and it ends paid.
        Payment.objects.select_for_update().get(pk=payment.pk)
        held = waits_for_this_session(marking)
        Payment.objects.filter(pk=payment.pk).update(status=Payment.Status.PAID)
    marking.join(30)
    assert held
    assert refused_as_decided(outcome[0]), outcome[0]
    assert not Sale.objects.exists() and not OutboxEvent.objects.filter(name="redsys.payment.paid").exists()


def test_a_print_while_another_prints_the_original_waits_and_prints_a_duplicate():
    payment, _order = started(1050)
    notify(notice_of(payment))
    run("printing.printer.create", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})
    outcome: list = [None]
    printing = in_a_thread(lambda: run("redsys.payment.print_receipt", {"id": str(payment.id)}), outcome)
    with atomic():
        # Another print of the same receipt, in this session: it holds the payment's row and prints the original.
        Payment.objects.select_for_update().get(pk=payment.pk)
        held = waits_for_this_session(printing)
        Payment.objects.filter(pk=payment.pk).update(receipt_pending=False)
    printing.join(30)
    assert held
    assert outcome[0].queued, outcome[0]
    assert [job.document["duplicate"] for job in PrintJob.objects.filter(usage="receipt")] == [True]
