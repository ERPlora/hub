"""The changes the assistant already asked for in the same conversation, in earlier runs of its automation (FLOW-F38,
«Ask me first»), and how each one stands now: each message starts a run of its own, which would know nothing of them."""

import datetime as dt
import json

import pydantic
from django.db.models import QuerySet
from django.utils import timezone
from live.operations import Operation

from apps.flow.models import FlowRun, Question
from base.business import business_zone

from .questions import proposal_held

#: How far back they are looked for, as long as a proposal waits for its answer, and how many are told at most.
SINCE = dt.timedelta(hours=72)
MOST = 5

_NOT_AGAIN = "It is not pending: do not ask for it again nor say that it waits, unless the new message expressly asks for it again."
_STANDS = {
    Question.Status.PENDING: "it waits for the business's yes. Do not ask for it again; say that it is not confirmed yet only if "
    "the new message asks about it.",
    Question.Status.REJECTED: f"the business said no. {_NOT_AGAIN}",
    Question.Status.EXPIRED: f"nobody answered in time, so it was not done. {_NOT_AGAIN}",
}
_DONE = "the business said yes and it is done. Do not do it again unless the new message expressly asks for another."
_NOT_DONE = f"it could not be done. {_NOT_AGAIN}"
_TOLD = (
    "What you already asked for in this same conversation before the new message, oldest first, and how each one stands now. "
    "It is the real state, also when your task says that you cannot see it:\n%s\n"
    "Answer what the new message asks; when it does not ask about these, do not mention them."
)


def _earlier(run: FlowRun) -> QuerySet[Question]:
    """The changes asked for in the conversation of ``run`` (the ``conversation_id`` of the notice that started it) by the
    earlier runs of its automation; none for a run that is in no conversation."""
    conversation = run.input.get("conversation_id")
    if not conversation:
        return Question.objects.none()
    return (
        Question.objects.select_related("run")
        .filter(flow_id=run.flow_id, run__input__conversation_id=conversation, created_at__gte=timezone.now() - SINCE)
        .exclude(run=run)
    )


def _log_since_asked(question: Question) -> list[dict]:
    """The log of ``question``'s run from the change it asked about on; empty for an «Ask someone first» question."""
    log = question.run.log
    for index, entry in enumerate(log):
        if entry["outcome"] == "assistant_proposed" and entry["at"] == question.created_at.isoformat():
            return log[index:]
    return []


def _stands(question: Question, log: list[dict]) -> str:
    if question.status in _STANDS:
        return _STANDS[Question.Status(question.status)]
    tried = (entry for entry in log[1:] if entry["outcome"] == "assistant_used" and entry["operation"] == log[0]["operation"])
    return _DONE if next(tried, {}).get("ok") else _NOT_DONE


def told(run: FlowRun) -> str:
    """What the assistant hears of them before it answers in ``run``; ``""`` when there is none."""
    lines = []
    for question in _earlier(run).order_by("-created_at", "-id")[:MOST]:
        if log := _log_since_asked(question):
            at = timezone.localtime(question.created_at, business_zone())
            lines.append(f"- [{at:%Y-%m-%d %H:%M}] {log[0]['operation']}: {_stands(question, log)}")
    return _TOLD % "\n".join(reversed(lines)) if lines else ""


def already_waits(run: FlowRun, op: Operation, arguments: str) -> bool:
    """Whether an earlier run already waits for a yes to ``op`` with the same data as ``arguments`` in the conversation of
    ``run``: a second one, approved too, would do it twice."""
    wanted = _data(op, arguments)
    waiting = _earlier(run).filter(status=Question.Status.PENDING, run__status=FlowRun.Status.ASKING)
    held = (proposal_held(question.run) or {} for question in waiting)
    return any(one.get("operation") == op.name and _data(op, one["arguments"]) == wanted for one in held)


def _data(op: Operation, arguments: str) -> object:
    """``arguments`` as ``op`` reads them, so the same data written another way are the same; as they came when it
    refuses them."""
    try:
        return op.input.model_validate(json.loads(arguments or "{}"))
    except (ValueError, pydantic.ValidationError):
        return arguments
