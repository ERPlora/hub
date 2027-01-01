"""When the scheduled tasks of Automations have something to do: the ``pending`` each declares in ``apps.py``.

Each says the first time its task finds work, read from the rows that task takes, or none when nothing waits: the
scheduler (``base.scheduler``) then keeps the task without a next run and the worker leaves the business alone for it.
"""

import datetime as dt

from django.db.models import Min, QuerySet
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.flow.models import FlowRun
from apps.flow.schemas.fields import DueIn
from base.schemas.scheduler import PendingOut

from .flows import scheduled_flows
from .reads import SYSTEM
from .runs import HISTORY_DAYS, RESUME_DAYS, failures_keeping_reads, finished_runs


def _first(rows: QuerySet, field: str) -> dict:
    return {"at": rows.aggregate(at=Min(field))["at"]}


@operation(
    "flow.schedule.next_fire",
    kind="query",
    permission=SYSTEM,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first automation on a schedule or a date starts "
        "(flow.schedule.fire_due); none when no automation waits for its time."
    },
)
def next_fire(ctx: OperationContext, data: DueIn) -> dict:
    return _first(scheduled_flows(), "next_fire_at")


@operation(
    "flow.run.next_resume",
    kind="query",
    permission=SYSTEM,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first run goes on after its wait, or a call's lease "
        "runs out (flow.run.resume_due); none when no run waits."
    },
)
def next_resume(ctx: OperationContext, data: DueIn) -> dict:
    return _first(FlowRun.objects.filter(status__in=[FlowRun.Status.WAITING, FlowRun.Status.CALLING]), "resume_at")


@operation(
    "flow.question.next_expiry",
    kind="query",
    permission=SYSTEM,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first question nobody answered runs out "
        "(flow.question.expire_due); none when no run waits for an answer."
    },
)
def next_expiry(ctx: OperationContext, data: DueIn) -> dict:
    return _first(FlowRun.objects.filter(status=FlowRun.Status.ASKING), "resume_at")


def _after(rows: QuerySet, field: str, days: int) -> dt.datetime | None:
    first = rows.aggregate(at=Min(field))["at"]
    return None if first is None else first + dt.timedelta(days=days)


@operation(
    "flow.run.next_prune",
    kind="query",
    permission=SYSTEM,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the history first has something to forget, the oldest "
        "finished run reaching its 90 days or a failure reaching the 7 days it keeps what its steps read "
        "(flow.run.prune); none when no run has finished."
    },
)
def next_prune(ctx: OperationContext, data: DueIn) -> dict:
    times = [
        _after(finished_runs(), "ended", HISTORY_DAYS),
        _after(failures_keeping_reads(), "finished_at", RESUME_DAYS),
    ]
    return {"at": min((at for at in times if at is not None), default=None)}


def agent_waiting_since() -> dt.datetime | None:
    """Since when the oldest step for the agent nobody has begun waits; ``None`` when none does."""
    due = FlowRun.objects.filter(status=FlowRun.Status.CALLING, resume_at__lte=timezone.now()).order_by("resume_at")
    for run in due.values("definition", "step_index", "resume_at"):
        if run["definition"]["steps"][run["step_index"]]["kind"] == "assistant":
            return run["resume_at"]
    return None
