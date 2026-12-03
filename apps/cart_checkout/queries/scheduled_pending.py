"""When the expiry of overdue carts has something to do: the ``pending`` its scheduled task declares in ``apps.py``.

It says the earliest expiry among the carts the cleanup takes (``expiring_carts``), or none when no cart expires: the
scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business alone for it.
"""

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.cart_checkout.schemas.carts import CleanupIn
from base.schemas.scheduler import PendingOut

from .reads import SYSTEM, expiring_carts


@operation(
    "cart_checkout.cart.next_expiry",
    kind="query",
    permission=SYSTEM,
    input=CleanupIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first active cart expires "
        "(cart_checkout.cart.cleanup_expired); none when no cart expires."
    },
)
def next_expiry(ctx: OperationContext, data: CleanupIn) -> dict:
    return {"at": expiring_carts().aggregate(at=Min("expires_at"))["at"]}
