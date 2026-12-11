"""The tables with an order from their QR that waits for the staff: Tables reads them by this operation's name, while
Online orders is on, and paints them Occupied (ONLINE_ORDER-F05)."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.online_order.models import Order
from apps.online_order.schemas.waiting_tables import WaitingTablesIn, WaitingTablesOut


@operation(
    "online_order.order.waiting_tables",
    kind="query",
    permission="online_order.view_order",
    input=WaitingTablesIn,
    output=WaitingTablesOut,
    # Tables' own read, as the business; a person asks the list of orders.
    ai=INTERNAL,
)
def waiting_tables(ctx: OperationContext, data: WaitingTablesIn) -> dict:
    waiting = Order.objects.filter(status=Order.Status.PENDING, table_id__isnull=False)
    return {"table_ids": list(waiting.order_by("table_id").values_list("table_id", flat=True).distinct())}
