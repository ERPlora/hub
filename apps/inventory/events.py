"""Events of the inventory app (``inventory.<entity>.<fact>``) and its reactions to the Sales app's events.

services/ records them in the outbox, in the command's transaction; live.py names the ones that
re-run each live query. Each event carries only what the WORKBOOK's «Lo que avisa» lists.

Reactions: a paid sale and a delivered sales order lower the stock, a voided sale restores it and a refund puts its
returned units back, each through an operation of this app run as the system, in its own transaction. The worker's
outbox relay (``base/relay.py``) hands each delivered event to ``react``; the operations are idempotent per sale (per
refund for a refund), so a repeated delivery changes nothing. Inventory requires neither ``sale`` nor ``sales_order``:
their events are its only link to them.
"""

from typing import Any

from django.db.models import TextChoices
from django.utils.translation import gettext_lazy as _
from live.context import Scope, system_context
from live.operations import get

PRODUCT_CREATED = "inventory.product.created"
PRODUCT_UPDATED = "inventory.product.updated"
PRODUCT_DELETED = "inventory.product.deleted"
# INVENTORY-F34: a deleted product brought back the same, by the recovery from a separate copy (BASE-F114).
PRODUCT_RESTORED = "inventory.product.restored"
PRODUCT_CATEGORIZED = "inventory.product.categorized"
PRODUCT_UNCATEGORIZED = "inventory.product.uncategorized"
# Not in the WORKBOOK's list: they only re-run the category lists of the screens (live.py).
CATEGORY_CREATED = "inventory.category.created"
CATEGORY_UPDATED = "inventory.category.updated"
CATEGORY_DELETED = "inventory.category.deleted"
# INVENTORY-F37: the whole strip put in a new order at once; the open screens and the till re-read it.
CATEGORY_REORDERED = "inventory.category.reordered"
STOCK_CHANGED = "inventory.stock.changed"
STOCK_THRESHOLD_CROSSED = "inventory.stock.threshold_crossed"
# Not in the WORKBOOK's list either: the settings decide what the panel counts, so it re-runs it.
CONFIG_UPDATED = "inventory.config.updated"

ALL = [
    PRODUCT_CREATED,
    PRODUCT_UPDATED,
    PRODUCT_DELETED,
    PRODUCT_RESTORED,
    PRODUCT_CATEGORIZED,
    PRODUCT_UNCATEGORIZED,
    CATEGORY_CREATED,
    CATEGORY_UPDATED,
    CATEGORY_DELETED,
    CATEGORY_REORDERED,
    STOCK_CHANGED,
    STOCK_THRESHOLD_CROSSED,
    CONFIG_UPDATED,
]
#: Recorded only by the recovery from a separate copy, never by something done in the business: no automation starts on
#: them.
SYSTEM_ONLY = [PRODUCT_RESTORED]

#: The amounts a product's events bring, in cents of the business's currency: an automation says them as money in
#: what a person reads.
AMOUNTS = frozenset({"price", "cost"})

#: A product added, changed, deleted or restored: what may change how many active products there are («Your catalog»).
PRODUCT_EVENTS = [PRODUCT_CREATED, PRODUCT_UPDATED, PRODUCT_DELETED, PRODUCT_RESTORED]
#: What re-runs the Panel's figures and its low-stock list, and with them the Home's panels: the settings decide which
#: articles track stock.
FIGURE_EVENTS = [*PRODUCT_EVENTS, STOCK_CHANGED, CONFIG_UPDATED]

# The Sales app's events (its WORKBOOK fixes their payload).
SALE_COMPLETED = "sale.sale.completed"
SALE_VOIDED = "sale.sale.voided"
# INVENTORY-F24: the units a refund returns go back to the stock.
SALE_REFUNDED = "sale.sale.refunded"

# Sales orders' event (its WORKBOOK fixes the payload): what an order delivered leaves the stock (INVENTORY-F39).
ORDER_DELIVERED = "sales_order.order.delivered"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    SALE_COMPLETED: "inventory.stock.apply_sale",
    SALE_VOIDED: "inventory.stock.restore_sale",
    SALE_REFUNDED: "inventory.stock.restore_refund",
    ORDER_DELIVERED: "inventory.stock.apply_delivery",
}


class Crossing(TextChoices):
    """Which way an article crossed its low-stock threshold (INVENTORY-F18)."""

    BELOW = "below", _("Low stock")
    RECOVERED = "recovered", _("Enough stock again")


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import Product, StockMovement, Unit  # the models are not loaded yet when this module is

    product = {"product_type": Product.Type, "unit": Unit}
    return {
        PRODUCT_UPDATED: product,
        PRODUCT_RESTORED: product,
        STOCK_CHANGED: {"movement_type": StockMovement.Type},
        STOCK_THRESHOLD_CROSSED: {"movement_type": StockMovement.Type, "crossing": Crossing},
    }


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
