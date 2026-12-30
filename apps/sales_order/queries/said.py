"""The order a delivery names, found as the delivery finds it, before the assistant's card: one that does not exist
draws no card and the model asks which one. A new order names none, and there is nothing to find."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.sales_order.queries.orders import find_order
from apps.sales_order.schemas.orders import OrderFoundOut, OrderSaidIn
from base.permissions import require_any


@operation(
    "sales_order.order.find",
    kind="query",
    permission=None,  # what the delivery asks for, checked below: no read of its own, so no automation offers it
    input=OrderSaidIn,
    output=OrderFoundOut,
    ai=INTERNAL,
)
def find_said_order(ctx: OperationContext, data: OrderSaidIn) -> dict:
    require_any(ctx, ("sales_order.manage",))
    if data.id is None and data.number is None:
        return {"id": None, "number": ""}
    order = find_order(data.id, data.number)
    return {"id": order.pk, "number": order.number}
