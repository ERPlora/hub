"""When the review of forgotten days has something to do: the ``pending`` its scheduled task declares in ``apps.py``.

It says the first time a working day still open has been open longer than the hours of the settings, read from the
open days the review takes, or none when no day is open: the scheduler (``base.scheduler``) then keeps the task without
a next run and the worker leaves the business alone for it.
"""

import datetime as dt

from django.db.models import Min
from live.context import OperationContext
from live.operations import operation

from apps.attendance.models import Record
from apps.attendance.schemas import EmptyIn
from base.schemas.scheduler import PendingOut

from .reads import SYSTEM, review_hours


@operation(
    "attendance.record.next_review",
    kind="query",
    permission=SYSTEM,
    input=EmptyIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first working day still open becomes a forgotten "
        "one (attendance.record.review_stale); none when no day is open."
    },
)
def next_review(ctx: OperationContext, data: EmptyIn) -> dict:
    first = Record.objects.filter(status=Record.Status.OPEN).aggregate(at=Min("clock_in_at"))["at"]
    return {"at": None if first is None else first + dt.timedelta(hours=review_hours())}
