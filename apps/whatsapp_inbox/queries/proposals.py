"""What the agent proposed in a conversation: what waits for the yes of somebody of the team, as the inbox shows it
(WHATSAPP_INBOX-F22, F25), and how each one stands, as the agent hears it."""

import datetime as dt
import json
from uuid import UUID

from django.db.models import Min, OuterRef, QuerySet
from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound, OperationError
from live.operations import INTERNAL, get, operation

from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.queries.reads import RECEIVE
from apps.whatsapp_inbox.schemas.agent_turns import DueIn
from apps.whatsapp_inbox.schemas.proposals import ProposalListIn, ProposalOut, ProposalRefIn, ProposalsOut
from base.acting_alone import yes_permission
from base.business import business_zone
from base.schemas.scheduler import PendingOut

NOT_FOUND = _("That change does not exist in this business.")
#: How far back the agent hears of them, and how many at most.
SINCE = dt.timedelta(hours=72)
MOST = 5
#: What each change that waits for the team does, and the read that names its booking.
ACTIONS = {
    "appointment.appointment.cancel": (_("Cancel an appointment"), "appointment.appointment.get"),
    "reservation.reservation.cancel": (_("Cancel a reservation"), "reservation.reservation.get"),
}
_STANDS = {
    (Proposal.Asks.TEAM, Proposal.Status.OPEN): "it waits for the yes of the team. Do not ask for it again.",
    (Proposal.Asks.TEAM, Proposal.Status.DONE): "the team said yes and it is done.",
    (Proposal.Asks.TEAM, Proposal.Status.FAILED): "the team said yes, but it could not be done.",
    (Proposal.Asks.TEAM, Proposal.Status.REFUSED): "the team said no: it was not done.",
    (Proposal.Asks.TEAM, Proposal.Status.EXPIRED): "nobody of the team answered in time: it was not done.",
    (Proposal.Asks.CUSTOMER, Proposal.Status.OPEN): "it waits for the customer's yes and is not saved.",
    (Proposal.Asks.CUSTOMER, Proposal.Status.DONE): "the customer said yes and it is saved. Do not make it again.",
}


def waiting(conversation_id: UUID, asks: str) -> QuerySet[Proposal]:
    """What still waits for the yes of ``asks`` in the conversation, the newest first."""
    return Proposal.objects.filter(
        conversation_id=conversation_id, asks=asks, status=Proposal.Status.OPEN, expires_at__gt=timezone.now()
    )


def to_tell(conversation_id: UUID | OuterRef) -> QuerySet[Proposal]:
    """What the team said yes to and the customer has not been told of, the oldest first."""
    return Proposal.objects.filter(
        conversation_id=conversation_id,
        asks=Proposal.Asks.TEAM,
        status__in=[Proposal.Status.DONE, Proposal.Status.FAILED],
        told_at=None,
    ).order_by("answered_at", "id")


def stands(conversation_id: UUID) -> str:
    """What was proposed in the conversation lately and how each one stands, a line each, the oldest first."""
    recent = Proposal.objects.filter(conversation_id=conversation_id, created_at__gte=timezone.now() - SINCE)
    told = [line for proposal in recent[:MOST] if (line := _line(proposal))]
    return "\n".join(reversed(told))


def _line(proposal: Proposal) -> str:
    stand = _STANDS.get((Proposal.Asks(proposal.asks), Proposal.Status(proposal.status)))
    if stand is None:
        return ""
    at = timezone.localtime(proposal.created_at, business_zone())
    data = json.dumps(proposal.arguments, ensure_ascii=False)
    total = f", total {proposal.total}" if proposal.total else ""
    return f"- [{at:%Y-%m-%d %H:%M}] {proposal.operation} {data}{total}: {stand}"


def proposal_out(ctx: OperationContext, proposal: Proposal) -> dict:
    with translation.override(ctx.language):
        return {
            "id": proposal.id,
            "conversation_id": proposal.conversation_id,
            "action": str(ACTIONS[proposal.operation][0]),
            "about": _about(ctx, proposal),
            "may_approve": ctx.has(yes_permission(get(proposal.operation))),
            "expires_at": proposal.expires_at,
            "created_at": proposal.created_at,
        }


def _about(ctx: OperationContext, proposal: Proposal) -> str:
    """The booking it changes by its own words, read as whoever asks."""
    read = get(ACTIONS[proposal.operation][1])
    try:
        return read(ctx, read.input.model_validate({"id": proposal.arguments["id"]})).label
    except OperationError:
        return ""


@operation(
    "whatsapp_inbox.proposal.list",
    kind="query",
    permission="whatsapp_inbox.view",
    input=ProposalListIn,
    output=ProposalsOut,
    ai={
        "asks": {
            "en": ("which cancellations wait for approval in this WhatsApp conversation?", "is a cancellation waiting for my yes on WhatsApp?"),
            "es": ("¿qué anulaciones esperan aprobación en esta conversación de WhatsApp?", "¿hay alguna anulación de WhatsApp esperando mi sí?"),
        },
        "description": "What the customer of a WhatsApp conversation asked to cancel and waits for the yes of the team: what "
        "it is, whose and for when, and whether this person may say yes (`whatsapp_inbox.proposal.answer`).",
    },
)
def list_proposals(ctx: OperationContext, data: ProposalListIn) -> dict:
    """Lists the cancellations the customer of a WhatsApp conversation asked for that wait for the team's yes, the
    oldest first. Each says what it does, whose booking it is and for when, until when it waits and whether the
    caller may say yes with whatsapp_inbox.proposal.answer."""
    rows = waiting(data.conversation_id, Proposal.Asks.TEAM).order_by("created_at", "id")
    return {"rows": [proposal_out(ctx, row) for row in rows]}


# Not an assistant tool: what names a cancellation on the card of ``whatsapp_inbox.proposal.answer`` (``A_PROPOSAL``).
@operation(
    "whatsapp_inbox.proposal.get",
    kind="query",
    permission="whatsapp_inbox.view",
    input=ProposalRefIn,
    output=ProposalOut,
    ai=INTERNAL,
)
def get_proposal(ctx: OperationContext, data: ProposalRefIn) -> dict:
    proposal = Proposal.objects.filter(pk=data.id, asks=Proposal.Asks.TEAM).first()
    if proposal is None:
        raise NotFound(str(NOT_FOUND), code="whatsapp_inbox.proposal_not_found")
    return proposal_out(ctx, proposal)


@operation(
    "whatsapp_inbox.proposal.next_expiry",
    kind="query",
    permission=RECEIVE,
    input=DueIn,
    output=PendingOut,
    ai={
        "description": "System only, for the scheduler: when the first change that waits for the team stops waiting "
        "(whatsapp_inbox.proposal.expire_due); none when none waits."
    },
)
def next_expiry(ctx: OperationContext, data: DueIn) -> dict:
    waits = Proposal.objects.filter(asks=Proposal.Asks.TEAM, status=Proposal.Status.OPEN)
    return waits.aggregate(at=Min("expires_at"))
