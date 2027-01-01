"""The yes or the no of the team to a cancellation a customer asked the agent for (WHATSAPP_INBOX-F22, F25)."""

import json
from uuid import UUID

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get, operation
from live.outbox import record_event

from apps.agent import acting
from apps.agent.task import Task
from apps.whatsapp_inbox import customer_rules as rules
from apps.whatsapp_inbox import events
from apps.whatsapp_inbox.models.agent import AgentTurn, Proposal
from apps.whatsapp_inbox.queries.proposals import ACTIONS, NOT_FOUND
from apps.whatsapp_inbox.queries.reads import RECEIVE
from apps.whatsapp_inbox.schemas.agent_turns import DueIn, ResumedOut
from apps.whatsapp_inbox.schemas.fields import ConversationRefIn
from apps.whatsapp_inbox.schemas.proposals import ProposalAnsweredOut, ProposalAnswerIn
from base.acting_alone import yes_permission
from base.queries.catalog_images import business_language
from base.queries.people import acting_name

from .agent_turns import APP, wait
from .auto_reply import flag_unanswered

ANSWERED = _("This was already answered or its time ran out. Nothing was done twice.")
BEYOND_YOU = _("Only someone who may do it themselves can say yes to “%(name)s”.")


@operation(
    "whatsapp_inbox.proposal.answer",
    kind="command",
    permission="whatsapp_inbox.reply",
    input=ProposalAnswerIn,
    output=ProposalAnsweredOut,
    ai={
        "asks": {
            "en": ("say yes to the cancellation Lucía asked for by WhatsApp", "refuse the cancellation asked for by WhatsApp"),
            "es": ("aprueba la anulación que ha pedido Lucía por WhatsApp", "rechaza la anulación pedida por WhatsApp"),
        },
        "description": "Say yes or no to a cancellation a customer asked for by WhatsApp and that waits for the team (from "
        "`whatsapp_inbox.proposal.list`): with the yes it is made at once and the customer is told; with the no nothing "
        "changes. The yes or the no is the one the person said, never your own.",
        "risk": "high",
    },
)
def answer_proposal(ctx: OperationContext, data: ProposalAnswerIn) -> dict:
    """Says yes or no to a cancellation a customer asked for by WhatsApp that waits for the team. A yes makes it at
    once, as the agent, and the customer is then told; it takes the right to make that change oneself. A no changes
    nothing and leaves the conversation to the team. One already answered, or whose time ran out, is refused."""
    # The customer is told by the worker (the reaction to whatsapp_inbox.proposal.closed), never in this request.
    with translation.override(ctx.language):
        proposal = _open(data.id)
        if data.approve and not ctx.has(yes_permission(get(proposal.operation))):
            message = str(BEYOND_YOU) % {"name": ACTIONS[proposal.operation][0]}
            raise PermissionDenied(message, code="whatsapp_inbox.approval_beyond_you")
    if data.approve:
        proposal.status, proposal.result = _made(ctx, proposal)
        wait(proposal.conversation_id)
    else:
        proposal.status = Proposal.Status.REFUSED
    _close(ctx, proposal, acting_name(ctx))
    if not data.approve:
        flag_unanswered(ctx, ConversationRefIn(id=proposal.conversation_id))
    return {"id": proposal.id, "status": proposal.status}


def _open(proposal_id: UUID) -> Proposal:
    """The change, locked behind the turn of its conversation, while it waits for the team."""
    waits = Proposal.objects.filter(pk=proposal_id, asks=Proposal.Asks.TEAM)
    conversation_id = waits.values_list("conversation_id", flat=True).first()
    if conversation_id is None:
        raise NotFound(str(NOT_FOUND), code="whatsapp_inbox.proposal_not_found")
    AgentTurn.objects.select_for_update().filter(conversation_id=conversation_id).first()
    proposal = waits.select_for_update().get()
    if proposal.status != Proposal.Status.OPEN or proposal.expires_at <= timezone.now():
        raise Conflict(str(ANSWERED), code="whatsapp_inbox.proposal_answered")
    return proposal


def _made(ctx: OperationContext, proposal: Proposal) -> tuple[str, str]:
    """The change made by its own operation: how it ended and what it gave."""
    task = Task(app=APP, language=business_language(ctx), instructions="")
    outcome = acting.run(ctx.scope, task, proposal.operation, json.dumps(proposal.arguments, ensure_ascii=False))
    if outcome.outcome != "ok":
        return Proposal.Status.FAILED, outcome.content
    return Proposal.Status.DONE, rules.told(proposal.operation, outcome.content)


def _close(ctx: OperationContext, proposal: Proposal, who: str = "") -> None:
    proposal.answered_with, proposal.answered_at = who[:500], timezone.now()
    proposal.save(update_fields=["status", "result", "answered_with", "answered_at"])
    payload = {"id": str(proposal.id), "conversation_id": str(proposal.conversation_id)}
    record_event(ctx, events.PROPOSAL_CLOSED, payload)


@operation(
    "whatsapp_inbox.proposal.expire_due",
    kind="command",
    permission=RECEIVE,
    input=DueIn,
    output=ResumedOut,
    ai={
        "description": "System only (the worker's scheduled task): closes the changes nobody of the team said yes to in "
        "time and leaves their conversations needing attention.",
        "risk": "normal",
    },
)
def expire_due(ctx: OperationContext, data: DueIn) -> dict:
    waits = Proposal.objects.select_for_update(skip_locked=True).filter(
        asks=Proposal.Asks.TEAM, status=Proposal.Status.OPEN, expires_at__lte=timezone.now()
    )
    due = list(waits)
    for proposal in due:
        proposal.status = Proposal.Status.EXPIRED
        _close(ctx, proposal)
        flag_unanswered(ctx, ConversationRefIn(id=proposal.conversation_id))
    return {"count": len(due)}
