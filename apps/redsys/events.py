"""Events of Redsys (``<app>.<entity>.<fact>``): recorded by its services, cited by live.py."""

SETTINGS_UPDATED = "redsys.settings.updated"
PAYMENT_STARTED = "redsys.payment.started"
PAYMENT_PAID = "redsys.payment.paid"
PAYMENT_DECLINED = "redsys.payment.declined"
REFUND_REQUESTED = "redsys.refund.requested"

ALL = [SETTINGS_UPDATED, PAYMENT_STARTED, PAYMENT_PAID, PAYMENT_DECLINED, REFUND_REQUESTED]

#: The data of its events that are amounts, in cents of the euro.
AMOUNTS = frozenset({"amount"})
