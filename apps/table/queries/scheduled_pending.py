"""When the expiry of the tables set aside has something to do: the ``pending`` its scheduled task declares in
``apps.py``.

It says the earliest end among the holds still on (``held``, the holds the expiry takes), or none when no table is set
aside: the scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business
alone for it.
"""

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.table.schemas.fields import NoIn
from base.schemas.scheduler import PendingOut

from .holds import SYSTEM, held


@operation(
    "table.hold.next_expiry",
    kind="query",
    permission=SYSTEM,
    input=NoIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the window of the first table set aside ends "
        "(table.hold.expire); none when no table is set aside."
    },
)
def next_expiry(ctx: OperationContext, data: NoIn) -> dict:
    return {"at": held().aggregate(at=Min("held_until"))["at"]}
