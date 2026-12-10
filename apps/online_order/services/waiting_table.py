"""The table an order waits at (ONLINE_ORDER-F05): the first order of a table without a check takes the table as it
arrives, so the floor and the till show it taken while somebody of the staff decides on it, and a rejected one frees
the table again when the check it opened is still empty."""

from live.context import OperationContext
from live.errors import NotFound

from apps.online_order.models import Order
from base.operations import call

#: How Sales names a check an online order opened.
ONLINE = "online"
#: How Tables names a table a booking holds.
RESERVED = "reserved"


def waiting_at(table_id) -> bool:
    """Whether an order of the table waits for somebody of the staff to decide on it."""
    return Order.objects.filter(table_id=table_id, status=Order.Status.PENDING).exists()


def take(seater: OperationContext, table) -> None:
    """Seats ``table`` as an online order's (Tables names ``seater``'s actor as its waiter), unless it already has an
    open check; what Tables refuses (a table out of service) is the caller's to answer. A Reserved table is left as it
    is: seating it would spend its booking, and only somebody of the staff accepting the order decides that."""
    if table.status != RESERVED and not any(check.order_id for check in table.checks):
        call(seater, "table.session.open", {"table_id": str(table.id), "source": ONLINE})


def free(ctx: OperationContext, order: Order) -> None:
    """Closes the checks of ``order``'s table that an online order opened and nobody wrote in, once nothing of the
    table waits any more: Tables voids their empty check of Sales and the table is free. With ``ctx``'s own
    permissions, as anybody closing a table."""
    if order.table_id is None or waiting_at(order.table_id):
        return
    try:
        table = call(ctx, "table.table.get", {"id": str(order.table_id)})
    except NotFound:
        # A table deleted since has no check left to close.
        return
    for seated in table.checks:
        check = call(ctx, "sale.order.get", {"order_id": str(seated.order_id)}) if seated.order_id else None
        if check is not None and check.source == ONLINE and not check.lines:
            call(ctx, "table.session.close", {"id": str(seated.id), "order_id": str(check.id)})
