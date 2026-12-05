"""Events of Redsys (``<app>.<entity>.<fact>``): recorded by its services, cited by live.py. And its reaction to Sales:
a sale paid online that is refunded or voided asks Redsys for its money back, run as the system in its own transaction
by the worker's outbox relay."""

from typing import Any

from live.context import Scope

from base.reactions import react_with

SETTINGS_UPDATED = "redsys.settings.updated"
PAYMENT_STARTED = "redsys.payment.started"
PAYMENT_PAID = "redsys.payment.paid"
PAYMENT_DECLINED = "redsys.payment.declined"
PAYMENT_TESTED = "redsys.payment.tested"
PAYMENT_RECEIPT_PRINTED = "redsys.payment.receipt_printed"
REFUND_REQUESTED = "redsys.refund.requested"
REFUND_DONE = "redsys.refund.done"
REFUND_FAILED = "redsys.refund.failed"

ALL = [
    SETTINGS_UPDATED,
    PAYMENT_STARTED,
    PAYMENT_PAID,
    PAYMENT_DECLINED,
    PAYMENT_TESTED,
    PAYMENT_RECEIPT_PRINTED,
    REFUND_REQUESTED,
    REFUND_DONE,
    REFUND_FAILED,
]

#: The data of its events that are amounts, in cents of the euro.
AMOUNTS = frozenset({"amount"})

SALE_REFUNDED = "sale.sale.refunded"
SALE_VOIDED = "sale.sale.voided"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {SALE_REFUNDED: "redsys.refund.request", SALE_VOIDED: "redsys.refund.request"}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
