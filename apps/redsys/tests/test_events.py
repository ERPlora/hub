"""Redsys's event vocabulary: ``redsys.<entity>.<fact in the past tense>``."""

from apps.redsys import events

from .conftest import A


def test_the_events():
    declared = {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}
    assert declared == {
        "SETTINGS_UPDATED": "redsys.settings.updated",
        "PAYMENT_STARTED": "redsys.payment.started",
        "PAYMENT_PAID": "redsys.payment.paid",
        "PAYMENT_DECLINED": "redsys.payment.declined",
        "PAYMENT_TESTED": "redsys.payment.tested",
        "PAYMENT_RECEIPT_PRINTED": "redsys.payment.receipt_printed",
        "REFUND_REQUESTED": "redsys.refund.requested",
        "REFUND_DONE": "redsys.refund.done",
        "REFUND_FAILED": "redsys.refund.failed",
        "SALE_REFUNDED": "sale.sale.refunded",
        "SALE_VOIDED": "sale.sale.voided",
    }
    assert events.ALL == [
        events.SETTINGS_UPDATED, events.PAYMENT_STARTED, events.PAYMENT_PAID, events.PAYMENT_DECLINED,
        events.PAYMENT_TESTED, events.PAYMENT_RECEIPT_PRINTED, events.REFUND_REQUESTED, events.REFUND_DONE,
        events.REFUND_FAILED,
    ]  # fmt: skip


def test_a_sale_refunded_or_voided_in_sales_asks_for_its_refund():
    assert events.REACTIONS == {"sale.sale.refunded": "redsys.refund.request", "sale.sale.voided": "redsys.refund.request"}


def test_an_event_it_does_not_react_to_runs_nothing():
    assert events.react(A, "sale.sale.completed", {"sale_id": "x"}) is None


def test_the_amount_an_event_brings_is_said_as_money():
    assert events.AMOUNTS == frozenset({"amount"})
