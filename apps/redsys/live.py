"""Live queries of Redsys and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.redsys import events

live("redsys.settings.get", on=[events.SETTINGS_UPDATED])

#: Everything that changes a payment or one of its refunds. A refund Redsys has not answered for a while becomes one to
#: settle with no event: the notification centre reads that one again by the clock.
PAYMENT_EVENTS = [
    events.PAYMENT_STARTED,
    events.PAYMENT_PAID,
    events.PAYMENT_DECLINED,
    events.PAYMENT_TESTED,
    events.PAYMENT_RECEIPT_PRINTED,
    events.REFUND_REQUESTED,
    events.REFUND_DONE,
    events.REFUND_FAILED,
]
live("redsys.payment.list", on=PAYMENT_EVENTS)
live("redsys.payment.get", on=PAYMENT_EVENTS)
