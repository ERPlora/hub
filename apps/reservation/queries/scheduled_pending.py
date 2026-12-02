"""When the release of the reservations nobody confirmed has something to do: the ``pending`` its scheduled task declares
in ``apps.py``.

It says the first time a pending reservation is past its time by more than the book's window, read from the
reservations the release takes (``unconfirmed``) on the business's wall clock, or none when no reservation is pending:
the scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business alone for
it.
"""

import datetime as dt

from live.context import OperationContext
from live.operations import operation

from apps.reservation.schemas.fields import NoIn
from apps.reservation.schemas.reservations import PendingOut

from .business import current_settings, starts_at
from .reads import SYSTEM
from .reservations import unconfirmed


@operation(
    "reservation.reservation.next_release",
    kind="query",
    permission=SYSTEM,
    input=NoIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the window of the first pending reservation nobody "
        "confirmed ends (reservation.reservation.release_unconfirmed); none when no reservation is pending."
    },
)
def next_release(ctx: OperationContext, data: NoIn) -> dict:
    first = unconfirmed().only("date", "time").first()
    if first is None:
        return {"at": None}
    window = dt.timedelta(minutes=current_settings().no_show_window_minutes)
    return {"at": starts_at(first.date, first.time) + window}
