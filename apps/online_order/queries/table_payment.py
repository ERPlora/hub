"""Paying a table's check by card from its page: what is left to pay, and how a payment that phone started is going.

Redsys is asked by its operations' names, only while it is on, with ``redsys.pay`` added to the page's visitor for
those calls alone (``payer``): nobody else holds it on the way. The table is named by its QR's code, as the page's
other reads name it, and read from Tables with no more than reading the table and its checks."""

from dataclasses import replace

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.online_order import queries
from apps.online_order.schemas.table_payment import TableCheckIn, TableCheckOut, TablePaymentIn, TablePaymentOut
from base.apps_on import active_apps
from base.operations import business_currency, call

PUBLIC = "online_order.public"
#: What Redsys's operations ask, added to the visitor only for them.
PAY = "redsys.pay"
#: What naming the table adds: reading it, with its open checks, and the table a check of Sales was at.
TABLE_READS = frozenset({"table.view_table", "table.view_session"})
#: Redsys's reasons for which the page is as always, also when the table has two checks.
TURNED_OFF = frozenset({"off", "currency"})
PAYMENT_NOT_FOUND = _("That payment does not exist.")


def payer(ctx: OperationContext) -> OperationContext:
    """``ctx`` able to ask Redsys for the table's payment (and nothing more)."""
    return replace(ctx, permissions=ctx.permissions | {PAY})


def table_reader(ctx: OperationContext) -> OperationContext:
    return replace(ctx, permissions=ctx.permissions | TABLE_READS)


def redsys_on(ctx: OperationContext) -> bool:
    return "redsys" in active_apps(ctx.scope)


def open_checks(table) -> list:
    """The table's open checks of Sales, oldest first."""
    return [check.order_id for check in table.checks if check.order_id]


def _not_offered(ctx: OperationContext, reason: str) -> dict:
    empty = {"order_id": None, "title": "", "version": None, "lines": [], "discount": 0, "total": 0}
    return {"payable": False, "reason": reason, "currency": business_currency(ctx.scope), **empty}


@operation(
    "online_order.public.check",
    kind="query",
    permission=PUBLIC,
    input=TableCheckIn,
    output=TableCheckOut,
    ai=INTERNAL,
)
def public_check(ctx: OperationContext, data: TableCheckIn) -> dict:
    table = queries.table_of(table_reader(ctx), data.code)
    if not redsys_on(ctx):
        return _not_offered(ctx, "off")
    checks = open_checks(table)
    if not checks:
        return _not_offered(ctx, "no_check")
    offered = call(payer(ctx), "redsys.payment.offer", {"order_id": str(checks[0])}).model_dump()
    if len(checks) > 1 and offered["reason"] not in TURNED_OFF:
        # Which of the checks is this phone's the Hub cannot tell: the staff charges it.
        return _not_offered(ctx, "split")
    return offered


def payment_not_found() -> NotFound:
    return NotFound(str(PAYMENT_NOT_FOUND), code="online_order.payment_not_found")


@operation(
    "online_order.public.payment",
    kind="query",
    permission=PUBLIC,
    input=TablePaymentIn,
    output=TablePaymentOut,
    ai=INTERNAL,
)
def public_payment(ctx: OperationContext, data: TablePaymentIn) -> dict:
    reader = table_reader(ctx)
    table = queries.table_of(reader, data.code)
    if not redsys_on(ctx):
        raise payment_not_found()
    try:
        said = call(payer(ctx), "redsys.payment.status", {"id": str(data.id)})
    except NotFound:
        raise payment_not_found() from None
    # Another table's payment is answered as an unknown one: the check it paid was never at this table.
    held_at = call(reader, "table.session.by_order", {"order_id": str(said.order_id)}).rows
    if not any(session.table_id == table.id for session in held_at):
        raise payment_not_found()
    return said.model_dump(exclude={"order_id"})
