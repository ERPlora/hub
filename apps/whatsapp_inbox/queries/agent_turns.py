"""When a turn of the agent left half-way is due again: the ``pending`` of its scheduled task."""

import datetime as dt

from django.db.models import DateTimeField, Exists, ExpressionWrapper, F, Min, OuterRef, Q, QuerySet
from django.db.models.functions import Coalesce
from live.context import OperationContext
from live.operations import operation

from apps.whatsapp_inbox.models.agent import AgentTurn
from apps.whatsapp_inbox.queries.proposals import to_tell
from apps.whatsapp_inbox.queries.reads import RECEIVE
from apps.whatsapp_inbox.schemas.agent_turns import DueIn
from base.schemas.scheduler import PendingOut

#: How long a turn nobody took may wait before it is handed to the agent again.
STUCK_AFTER = dt.timedelta(minutes=1)


def left_to_do() -> QuerySet[AgentTurn]:
    """The conversations with something for the agent, each with when it is due (``due_at``)."""
    waits = ExpressionWrapper(F("updated_at") + STUCK_AFTER, output_field=DateTimeField())
    return AgentTurn.objects.filter(
        Q(waiting_since__isnull=False)
        | Exists(to_tell(OuterRef("conversation_id")))
        | Q(heard__isnull=False) & (Q(done__isnull=True) | ~Q(heard=F("done")))
    ).annotate(due_at=Coalesce("lease_until", "waiting_since", waits))


def waiting_since() -> dt.datetime | None:
    """Since when the oldest turn nobody has begun waits; ``None`` when none does."""
    return AgentTurn.objects.aggregate(at=Min("waiting_since"))["at"]


@operation(
    "whatsapp_inbox.agent_turn.next_resume",
    kind="query",
    permission=RECEIVE,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first conversation the agent left half-way is due again "
        "(whatsapp_inbox.agent_turn.resume); none when it left none."
    },
)
def next_resume(ctx: OperationContext, data: DueIn) -> dict:
    return left_to_do().aggregate(at=Min("due_at"))
