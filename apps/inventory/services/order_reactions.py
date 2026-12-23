"""Reaction to Sales orders (events.py; INVENTORY-F39): a delivered order lowers the stock of what it delivered, once,
as a sale does. Sales orders is not required: its event is the only link."""

from live.context import OperationContext
from live.operations import operation

from apps.inventory.models import SaleStock
from apps.inventory.schemas.sale_reactions import OrderDeliveredIn, SaleStockOut
from apps.inventory.services.sale_reactions import lower_once, sale_result, sale_stock
from apps.inventory.services.writes import SYSTEM


@operation(
    "inventory.stock.apply_delivery",
    kind="command",
    permission=SYSTEM,
    input=OrderDeliveredIn,
    output=SaleStockOut,
    ai={
        "description": "Lower the stock of what a sales order delivered, by its boxes or its real weight (run by the "
        "platform when Sales orders reports a delivered order).",
        "risk": "high",
    },
)
def apply_delivery(ctx: OperationContext, data: OrderDeliveredIn) -> dict:
    """Each line lowers its product once, with the order as reference and its number and its invoice's for the ledger;
    an order seen before changes nothing."""
    order, created = sale_stock(data.id, SaleStock.State.UNMOVED)
    if not created:
        return sale_result(order, applied=False, movements=0)
    order.is_order = True
    order.sale_number = data.number[: SaleStock._meta.get_field("sale_number").max_length]
    order.document_number = data.invoice_number[: SaleStock._meta.get_field("document_number").max_length]
    units = [(line.product_id, line.quantity) for line in data.lines if line.quantity > 0]
    return lower_once(ctx, order, units)
