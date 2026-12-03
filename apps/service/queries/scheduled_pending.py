"""When the expiry of the sessions held at the till has something to do: the ``pending`` its scheduled task declares in
``apps.py``.

It says the earliest deadline among the sessions still held (``held_sessions``, the sessions the expiry takes), or none
when no session is held: the scheduler (``base.scheduler``) then keeps the task without a next run and the worker
leaves the business alone for it.
"""

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.service.schemas.fields import NoIn
from base.schemas.scheduler import PendingOut

from .grants import held_sessions
from .reads import SYSTEM


@operation(
    "service.session.next_expiry",
    kind="query",
    permission=SYSTEM,
    input=NoIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first session held at the till reaches the end of "
        "its day (service.session.expire); none when no session is held."
    },
)
def next_expiry(ctx: OperationContext, data: NoIn) -> dict:
    return {"at": held_sessions().aggregate(at=Min("hold_until"))["at"]}
