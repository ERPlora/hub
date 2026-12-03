"""How long the queue keeps a job (PRINTING-F20): the platform's prune forgets the jobs that ended 30 days ago."""

import logging

from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.printing import events
from apps.printing.models import PrintJob
from apps.printing.queries.jobs import KEEP_FINISHED, SYSTEM, ended_jobs
from apps.printing.schemas.fields import EmptyIn
from apps.printing.schemas.jobs import PruneOut

# Named after the package, not this module, so the prune's log lines keep the logger name they are filtered by.
logger = logging.getLogger("apps.printing.services")

#: The most jobs one prune deletes: a run never holds the queue for long.
PRUNE_BATCH = 500


# Not an assistant tool: a scheduled task of the platform.
@operation("printing.job.prune", kind="command", permission=SYSTEM, input=EmptyIn, output=PruneOut, ai=INTERNAL)
def prune_jobs(ctx: OperationContext, data: EmptyIn) -> dict:
    """Deletes the jobs that ended over ``KEEP_FINISHED`` ago (the oldest first, ``PRUNE_BATCH`` at most).
    A job still waiting or sent is never touched; a deleted job's key can be queued again."""
    cutoff = timezone.now() - KEEP_FINISHED
    doomed = list(
        ended_jobs()
        .filter(ended__lt=cutoff)
        .order_by("ended", "id")
        .values_list("pk", flat=True)[:PRUNE_BATCH]
    )
    if doomed:
        PrintJob.objects.filter(pk__in=doomed).delete()
        # Counted: a silent prune cannot be told from lost data the day somebody looks for an old job.
        logger.info("printing: deleted %d finished jobs older than %d days", len(doomed), KEEP_FINISHED.days)
        record_event(ctx, events.JOB_PRUNED, {"count": len(doomed)})
    return {"count": len(doomed)}
