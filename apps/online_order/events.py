"""Events of Online orders (``<app>.<entity>.<fact>``): recorded by services.py, cited by live.py.

Online orders reacts to no event of another app, so this module only names its own.
"""

QR_CODE_REGENERATED = "online_order.qr_code.regenerated"

ORDER_SENT = "online_order.order.sent"
ORDER_ACCEPTED = "online_order.order.accepted"
ORDER_REJECTED = "online_order.order.rejected"
#: What changes the orders waiting for the staff.
ORDER_EVENTS = (ORDER_SENT, ORDER_ACCEPTED, ORDER_REJECTED)

SETTINGS_UPDATED = "online_order.settings.updated"

ALL = [QR_CODE_REGENERATED, *ORDER_EVENTS, SETTINGS_UPDATED]

#: The amounts its events bring (an order's total), in the business's minor unit: an automation says them as money in
#: what a person reads.
AMOUNTS = frozenset({"total"})
