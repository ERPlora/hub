"""Events of Sales orders (``sales_order.order.<fact>``) and its reactions to Customers' events.

services/ records them in the outbox in the command's transaction; live.py names the ones that re-run each live query.
A card merged into another hands its orders to the card that stays, and an erased card's orders take the name it keeps,
each through an operation of this app run as the system. The worker's outbox relay (``base/relay.py``) hands each
delivered event to ``react``; a repeated delivery changes nothing.
"""

from typing import Any

from live.context import Scope

from base.reactions import react_with

ORDER_CREATED = "sales_order.order.created"
ORDER_UPDATED = "sales_order.order.updated"
ORDER_CANCELLED = "sales_order.order.cancelled"
ORDER_DELIVERED = "sales_order.order.delivered"

ALL = [ORDER_CREATED, ORDER_UPDATED, ORDER_CANCELLED, ORDER_DELIVERED]

#: The amounts its events bring, in the business's minor unit: an automation says them as money.
AMOUNTS = frozenset({"total"})

# Customers' events (its WORKBOOK fixes the payloads): the cards an order is taken for.
CUSTOMER_CREATED = "customer.customer.created"
CUSTOMER_UPDATED = "customer.customer.updated"
CUSTOMER_DELETED = "customer.customer.deleted"
CUSTOMER_MERGED = "customer.customer.merged"
CUSTOMER_ERASED = "customer.customer.erased"
CUSTOMER_RESTORED = "customer.customer.restored"
CARD_EVENTS = [CUSTOMER_CREATED, CUSTOMER_UPDATED, CUSTOMER_DELETED, CUSTOMER_MERGED, CUSTOMER_ERASED, CUSTOMER_RESTORED]

# Invoicing's events: what a customer owes changes with them.
INVOICE_ISSUED = "invoice.invoice.issued"
INVOICE_RECTIFIED = "invoice.invoice.rectified"
INVOICE_PAID = "invoice.invoice.paid"
INVOICE_EVENTS = [INVOICE_ISSUED, INVOICE_RECTIFIED, INVOICE_PAID]

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    CUSTOMER_MERGED: "sales_order.order.reassign",
    CUSTOMER_ERASED: "sales_order.order.forget_customer",
}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
