"""What tells a person that an automation waits for their answer (FLOW-F40): the bell's count and the device's notices of
the questions «Waiting for your answer» shows them (``questions.pending_for``)."""

from django.db.models import Count, Min
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.flow.models import Question
from apps.flow.phrasing import action_label
from apps.flow.schemas.questions import PendingCountIn, PendingCountOut, QuestionNoticesIn, QuestionNoticesOut
from base.inbox_notices import NOTICES_WINDOW

from .questions import pending_for, proposed_action
from .reads import ANSWER


@operation(
    "flow.question.count_pending",
    kind="query",
    permission=ANSWER,
    input=PendingCountIn,
    output=PendingCountOut,
    not_for_models="system",
)
def count_pending(ctx: OperationContext, data: PendingCountIn) -> dict:
    return pending_for(ctx).aggregate(count=Count("id"), earliest=Min("expires_at"))


def _asks(ctx: OperationContext, question: Question) -> str:
    """What ``question`` asks, in a line: the action of the assistant's change it waits on, in the reader's language, or
    the question as its step wrote it."""
    op = proposed_action(question.run)
    return action_label(op, ctx.language) if op else question.title


@operation(
    "flow.question.notices",
    kind="query",
    permission=ANSWER,
    input=QuestionNoticesIn,
    output=QuestionNoticesOut,
    not_for_models="system",
)
def notices(ctx: OperationContext, data: QuestionNoticesIn) -> dict:
    since = data.since or timezone.now() - NOTICES_WINDOW
    asked = pending_for(ctx).filter(created_at__gte=since).order_by("-created_at", "-id")[: data.limit]
    return {
        "rows": [
            {"id": row.id, "at": row.created_at, "flow_name": row.flow.name, "asks": _asks(ctx, row)} for row in asked
        ]
    }
