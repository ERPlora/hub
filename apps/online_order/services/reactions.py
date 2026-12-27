"""Reactions to Customers (events.py): the orders of a card merged into another move to the one that stays, and those of
a card whose personal data was erased forget where they were delivered and what their attempt sent (ONLINE_ORDER-F17)."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.customer.services.writes import lock_customers
from apps.online_order import events
from apps.online_order.models import Order
from apps.online_order.schemas.reactions import ErasedIn, MergedIn, ReactionOut

#: The platform's own writes: the system has every permission; no role is given this one.
SYSTEM = "online_order.system"


@operation(
    "online_order.customer.reassign",
    kind="command",
    permission=SYSTEM,
    input=MergedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def reassign_customer(ctx: OperationContext, data: MergedIn) -> dict:
    """The orders of a card merged into another move to the card that stays."""
    # The card that stays before the orders that move to it, as Customers locks it while merging; one already gone
    # takes nothing.
    if data.id == data.absorbed_id or not lock_customers([data.id]):
        return {"changed": 0}
    moved = Order.objects.filter(customer_id=data.absorbed_id).update(customer_id=data.id)
    if moved:
        record_event(ctx, events.CUSTOMER_REASSIGNED, {"id": str(data.id), "absorbed_id": str(data.absorbed_id)})
    return {"changed": moved}


@operation(
    "online_order.customer.erase",
    kind="command",
    permission=SYSTEM,
    input=ErasedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def erase_customer(ctx: OperationContext, data: ErasedIn) -> dict:
    """The delivery orders of an erased card lose where they went, also those already decided, and every order of the
    card what its attempt sent, kept as a digest of the name, the phone and the address. The check of Sales keeps its
    copy: it is a tax document."""
    hers = Order.objects.filter(customer_id=data.id).exclude(address="", postal_code="", attempt_key__isnull=True)
    changed = hers.update(address="", postal_code="", attempt_key=None, attempt_digest="")
    if changed:
        record_event(ctx, events.CUSTOMER_ERASED, {"id": str(data.id)})
    return {"changed": changed}
