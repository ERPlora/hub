"""When the prune of the queue has something to do: the ``pending`` its scheduled task declares in ``apps.py``.

It says when the oldest job that ended (``ended_jobs``, the jobs the prune takes) turns ``KEEP_FINISHED`` old, or none
when no job ended: the scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the
business alone for it.
"""

from django.db.models import Min
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.printing.schemas.fields import EmptyIn
from base.schemas.scheduler import PendingOut

from .jobs import KEEP_FINISHED, SYSTEM, ended_jobs


# Not an assistant tool: what the scheduler reads.
@operation("printing.job.next_prune", kind="query", permission=SYSTEM, input=EmptyIn, output=PendingOut, ai=INTERNAL)
def next_prune(ctx: OperationContext, data: EmptyIn) -> dict:
    oldest = ended_jobs().aggregate(at=Min("ended"))["at"]
    return {"at": None if oldest is None else oldest + KEEP_FINISHED}
