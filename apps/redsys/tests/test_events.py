"""Redsys's event vocabulary: ``redsys.<entity>.<fact in the past tense>``."""

from apps.redsys import events


def test_the_events():
    declared = {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}
    assert declared == {
        "SETTINGS_UPDATED": "redsys.settings.updated",
        "PAYMENT_STARTED": "redsys.payment.started",
        "PAYMENT_PAID": "redsys.payment.paid",
        "PAYMENT_DECLINED": "redsys.payment.declined",
        "PAYMENT_RECEIPT_PRINTED": "redsys.payment.receipt_printed",
        "REFUND_REQUESTED": "redsys.refund.requested",
    }
    assert events.ALL == [
        events.SETTINGS_UPDATED, events.PAYMENT_STARTED, events.PAYMENT_PAID, events.PAYMENT_DECLINED,
        events.PAYMENT_RECEIPT_PRINTED, events.REFUND_REQUESTED,
    ]  # fmt: skip


def test_the_amount_an_event_brings_is_said_as_money():
    assert events.AMOUNTS == frozenset({"amount"})
