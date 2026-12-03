"""When the daily auto-close has something to do: the ``pending`` its scheduled task declares in ``apps.py``.

It says the first cut-off that closes the oldest open session, read from the same sessions and settings the auto-close
takes, or none when nothing can close: the scheduler (``base.scheduler``) then keeps the task without a next run and
the worker leaves the business alone for it.
"""

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.cash_register.models import Session
from apps.cash_register.schemas.fields import EmptyIn
from base.schemas.scheduler import PendingOut

from .auto_close import next_cut_off
from .ownership import SESSIONS
from .settings import current_settings

#: Run only by the platform (the scheduler): no role holds it.
SYSTEM = "cash_register.system"


@operation(
    "cash_register.session.next_auto_close",
    kind="query",
    permission=SYSTEM,
    input=EmptyIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the daily auto-close closes the open session "
        "(cash_register.session.auto_close); none with no session open or the auto-close off."
    },
)
def next_auto_close(ctx: OperationContext, data: EmptyIn) -> dict:
    settings = current_settings()
    if not settings.auto_close_enabled:
        return {"at": None}
    oldest = SESSIONS.visible(ctx).filter(status=Session.Status.OPEN).aggregate(at=Min("opened_at"))["at"]
    return {"at": None if oldest is None else next_cut_off(oldest, settings.auto_close_time)}
