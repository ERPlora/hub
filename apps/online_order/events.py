"""Events of Online orders (``<app>.<entity>.<fact>``): recorded by services.py, cited by live.py.

Its one reaction: a customer's card merged into another in Customers hands its orders to the card that stays
(``customer.customer.merged``), through this app's own operation run as the system. The worker's outbox relay
(``base/relay.py``) hands each delivered event to ``react``; a repeated delivery changes nothing.
"""

from typing import Any

from live.context import Scope

from base.reactions import react_with

QR_CODE_REGENERATED = "online_order.qr_code.regenerated"

ORDER_SENT = "online_order.order.sent"
ORDER_ACCEPTED = "online_order.order.accepted"
ORDER_REJECTED = "online_order.order.rejected"
#: What changes the orders waiting for the staff.
ORDER_EVENTS = (ORDER_SENT, ORDER_ACCEPTED, ORDER_REJECTED)

SETTINGS_UPDATED = "online_order.settings.updated"
CUSTOMER_REASSIGNED = "online_order.customer.reassigned"

DELIVERY_ZONE_CREATED = "online_order.delivery_zone.created"
DELIVERY_ZONE_UPDATED = "online_order.delivery_zone.updated"
DELIVERY_ZONE_DELETED = "online_order.delivery_zone.deleted"
DELIVERY_ZONE_EVENTS = (DELIVERY_ZONE_CREATED, DELIVERY_ZONE_UPDATED, DELIVERY_ZONE_DELETED)

ALL = [QR_CODE_REGENERATED, *ORDER_EVENTS, SETTINGS_UPDATED, CUSTOMER_REASSIGNED, *DELIVERY_ZONE_EVENTS]

# Another app's event (its WORKBOOK fixes the payload).
CUSTOMER_MERGED = "customer.customer.merged"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {CUSTOMER_MERGED: "online_order.customer.reassign"}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)

#: The amounts its events bring (an order's total), in the business's minor unit: an automation says them as money in
#: what a person reads.
AMOUNTS = frozenset({"total"})
