"""Reactions to Customers' events (SALES_ORDER-F13, F14), run as the system: the orders follow the card that stays
when two cards are merged, and forget the copied name of a card whose personal data was erased."""

from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.sales_order import events
from apps.sales_order.models import SalesOrder
from apps.sales_order.schemas.orders import ReactionOut
from base.operations import call
from base.schemas.customer_events import ErasedIn, MergedIn

SYSTEM = "sales_order.system"


def _updated(ctx: OperationContext, orders) -> None:
    for order_id, number in orders:
        record_event(ctx, events.ORDER_UPDATED, {"id": str(order_id), "number": number})


@operation(
    "sales_order.order.reassign",
    kind="command",
    permission=SYSTEM,
    input=MergedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def reassign(ctx: OperationContext, data: MergedIn) -> dict:
    """The orders of a card merged into another move to the card that stays, with its name; one already gone takes
    nothing."""
    orders = SalesOrder.objects.select_for_update().filter(customer_id=data.absorbed_id)
    moved = list(orders.values_list("id", "number"))
    if data.id == data.absorbed_id or not moved:
        return {"changed": 0}
    try:
        name = call(ctx, "customer.customer.detail", {"id": str(data.id)}).name
    except NotFound:
        return {"changed": 0}
    changed = orders.update(customer_id=data.id, customer_name=name[:255])
    _updated(ctx, moved)
    return {"changed": changed}


@operation(
    "sales_order.order.forget_customer",
    kind="command",
    permission=SYSTEM,
    input=ErasedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def forget_customer(ctx: OperationContext, data: ErasedIn) -> dict:
    """The orders of an erased card keep their lines and figures and forget the name they copied of it; its invoices
    keep theirs, which are tax documents."""
    orders = SalesOrder.objects.select_for_update().filter(customer_id=data.id).exclude(customer_name="")
    forgotten = list(orders.values_list("id", "number"))
    changed = orders.update(customer_name="")
    _updated(ctx, forgotten)
    return {"changed": changed}
