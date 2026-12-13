"""The table's check on its page: one read, by its QR's code, to show the check and to pay it by card.

The page shows the whole check as Sales keeps it, whatever rang each line up (that phone, another phone at the table,
the waiter at the till), also when the business does not take payments from the table. While Redsys is on it is asked
whether the customer may pay the check by card now, and when they may, its answer is the check the page shows and pays.
A table whose check the staff split in two shows both, to pay with the staff. Sales is read by its operations' names
with what valuing a check asks added to the page's visitor for those reads alone."""

from dataclasses import replace

from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation

from apps.online_order import queries
from apps.online_order.queries.table_payment import PUBLIC, open_checks, payer, redsys_on, table_reader
from apps.online_order.schemas.table_payment import TableCheckIn, TableCheckOut
from apps.sale.customer_check import VALUING, customer_line
from base.operations import business_currency, call

#: Redsys's reasons for which the page says nothing of paying, also when the table has two checks.
TURNED_OFF = frozenset({"off", "currency"})


def _shown(ctx: OperationContext, checks: list, reason: str) -> dict:
    """The table's open ``checks`` with their lines and their total, not to pay by card for ``reason``."""
    reader = replace(ctx, permissions=ctx.permissions | VALUING)
    said = {"payable": False, "reason": reason, "order_id": None, "title": "", "version": None, "lines": []}
    said |= {"discount": 0, "total": 0, "currency": business_currency(ctx.scope)}
    for order_id in checks:
        check = call(reader, "sale.order.get", {"order_id": str(order_id)})
        said["title"] = said["title"] or check.label
        if check.status != "open" or not check.lines:
            continue
        try:
            valued = call(reader, "sale.checkout.preview", {"order_id": str(order_id)})
        except Conflict:
            # A check Sales cannot value (a line no tax rule applies to) is the staff's to sort out at the till.
            continue
        said["lines"] += [customer_line(line) for line in valued.lines]
        said["discount"] += valued.ticket_discount_amount
        said["total"] += valued.total
    return said


@operation(
    "online_order.public.check",
    kind="query",
    permission=PUBLIC,
    input=TableCheckIn,
    output=TableCheckOut,
    ai=INTERNAL,
)
def public_check(ctx: OperationContext, data: TableCheckIn) -> dict:
    checks = open_checks(queries.table_of(table_reader(ctx), data.code))
    if not checks:
        return _shown(ctx, [], "no_check")
    if not redsys_on(ctx):
        return _shown(ctx, checks, "off")
    offered = call(payer(ctx), "redsys.payment.offer", {"order_id": str(checks[0])}).model_dump()
    if len(checks) == 1:
        return offered if offered["payable"] else _shown(ctx, checks, offered["reason"])
    # Which of the checks is this phone's the Hub cannot tell: the staff charges them.
    return _shown(ctx, checks, offered["reason"] if offered["reason"] in TURNED_OFF else "split")
