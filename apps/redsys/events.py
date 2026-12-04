"""Events of Redsys (``<app>.<entity>.<fact>``): recorded by its services, cited by live.py."""

SETTINGS_UPDATED = "redsys.settings.updated"
PAYMENT_STARTED = "redsys.payment.started"

ALL = [SETTINGS_UPDATED, PAYMENT_STARTED]

#: The data of its events that are amounts, in cents of the euro.
AMOUNTS = frozenset({"amount"})
