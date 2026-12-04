"""Starting the payment of a table's check by card from its page: the check the customer had before them, if it is
still the table's only open one, paid through Redsys's operation with ``redsys.pay`` added for that call alone.

Where Redsys sends the customer back is the table's page, built here: the browser never names it. The code's row stays
locked until the COMMIT, as an order's send locks it: a regeneration of the table's code waits for this payment, and one
that came first leaves the old code starting nothing. Each tap is a payment of its own: the check is not locked."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict
from live.operations import INTERNAL, operation

from apps.online_order.models import TableCode
from apps.online_order.queries import table_of
from apps.online_order.queries.table_payment import PUBLIC, open_checks, payer, redsys_on, table_reader
from apps.online_order.schemas.table_payment import TablePayIn, TablePayOut
from base.operations import call
from base.throttle import RateLimited, allow

#: Payments one table, and the whole business, may start within ``ATTEMPT_WINDOW`` seconds. By table, not by phone:
#: the phones on the restaurant's Wi-Fi share one address.
TABLE_ATTEMPTS = 10
BUSINESS_ATTEMPTS = 120
ATTEMPT_WINDOW = 600
TOO_MANY_ATTEMPTS = _("Too many attempts in a row. Wait a few minutes or pay with the staff.")
STAFF = _("This check is paid with the staff.")
SPLIT = _("This table's check is split: pay it with the staff.")
CHECK_CHANGED = _("The check has changed. Review it and pay again.")


def _counted(ctx: OperationContext, table_id) -> None:
    """One more attempt of this table and of the business; 429 past either limit."""
    slug = ctx.scope.key
    within = allow(f"online_order:pay:{slug}:{table_id}", limit=TABLE_ATTEMPTS, window=ATTEMPT_WINDOW) and allow(
        f"online_order:pay:{slug}", limit=BUSINESS_ATTEMPTS, window=ATTEMPT_WINDOW
    )
    if not within:
        raise RateLimited(str(TOO_MANY_ATTEMPTS))


@operation(
    "online_order.public.pay",
    kind="command",
    permission=PUBLIC,
    input=TablePayIn,
    output=TablePayOut,
    ai=INTERNAL,
)
def public_pay(ctx: OperationContext, data: TablePayIn) -> dict:
    table = table_of(table_reader(ctx), data.code, codes=TableCode.objects.select_for_update())
    if not redsys_on(ctx):
        raise Conflict(str(STAFF), code="online_order.pay_with_staff")
    _counted(ctx, table.id)
    checks = open_checks(table)
    if len(checks) > 1:
        raise Conflict(str(SPLIT), code="online_order.check_split")
    if checks != [data.order_id]:
        raise Conflict(str(CHECK_CHANGED), code="online_order.check_changed")
    back = f"/p/{ctx.scope.key}/order/{data.code}"
    started = call(
        payer(ctx), "redsys.payment.start", {"order_id": str(data.order_id), "version": data.version, "return_path": back}
    )
    return {"id": started.id, "url": started.url, "fields": started.fields.model_dump()}
