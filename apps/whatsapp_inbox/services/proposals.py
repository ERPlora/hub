"""What the agent proposes and is only made with a yes (WHATSAPP_INBOX-F22, F25, F45): a cancellation, with the yes of
somebody of the team, and an order, with the customer's, which is checked against the order that was proposed."""

import datetime as dt
import json
from dataclasses import dataclass

from django.utils import timezone
from live.assistant import error_content
from live.context import OperationContext
from live.operations import atomic
from live.outbox import record_event

from apps.agent import acting
from apps.agent.task import Task
from apps.whatsapp_inbox import customer_rules as rules
from apps.whatsapp_inbox import events
from apps.whatsapp_inbox.models.agent import Proposal
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.queries.proposals import waiting

#: How long somebody of the team has to say yes, and the customer to an order at the prices of the day.
TEAM_HAS = dt.timedelta(hours=72)
CUSTOMER_HAS = dt.timedelta(hours=24)

LEFT_WAITING = "It waits for the yes of the team and nothing has changed yet. Tell them that you are checking it and will confirm it here."
ALREADY_WAITING = error_content("whatsapp_inbox.already_waiting", "Not asked for again: it already waits for the yes of the team.")
NOT_SAVED = "Nothing is saved. Propose this order to the customer, with its total and its day, and ask if it is right."
NOT_THAT_ORDER = (
    "Nothing is saved: their yes is not to this order as it was proposed to them. Propose it to them as it is now and ask "
    "if it is right."
)


class _NotKept(Exception):
    """The order was only worked out: what it wrote is undone."""


@dataclass(frozen=True)
class Talk:
    """The conversation the agent works on, and the message of the customer it answers."""

    ctx: OperationContext
    task: Task
    conversation: Conversation
    message: Message


def for_the_team(talk: Talk, name: str, data: dict) -> str:
    """Leave ``name`` with ``data`` waiting for the team, once per booking; what the model hears."""
    conversation = talk.conversation
    asked = waiting(conversation.id, Proposal.Asks.TEAM)
    if any(one.operation == name and one.arguments["id"] == data["id"] for one in asked):
        return ALREADY_WAITING
    proposal = Proposal.objects.create(
        conversation=conversation,
        asks=Proposal.Asks.TEAM,
        operation=name,
        arguments=data,
        expires_at=timezone.now() + TEAM_HAS,
    )
    record_event(talk.ctx, events.PROPOSAL_ASKED, {"id": str(proposal.id), "conversation_id": str(conversation.id)})
    return json.dumps({"waiting": LEFT_WAITING})


def for_the_customer(talk: Talk, name: str, data: dict) -> str:
    """Make ``name`` with ``data`` when the customer's new message says yes to it as it was proposed; otherwise propose it.
    What the model hears."""
    their_yes = data.pop(rules.THEIR_YES, "")
    open_one = waiting(talk.conversation.id, Proposal.Asks.CUSTOMER).select_for_update().first()
    accepted = open_one if open_one and _says_yes(open_one, talk.message, data, their_yes) else None
    content, total, kept = _worked_out(talk, name, accepted.arguments if accepted else data, accepted)
    if total is None:
        return content
    if kept and accepted is not None:
        accepted.status, accepted.answered_with, accepted.answered_at = Proposal.Status.DONE, their_yes[:500], timezone.now()
        accepted.save(update_fields=["status", "answered_with", "answered_at"])
        return content
    waiting(talk.conversation.id, Proposal.Asks.CUSTOMER).update(status=Proposal.Status.REPLACED)
    order = json.loads(content)
    Proposal.objects.create(
        conversation=talk.conversation,
        asks=Proposal.Asks.CUSTOMER,
        operation=name,
        arguments={**data, "delivery_date": order["delivery_date"]},
        total=total,
        expires_at=timezone.now() + CUSTOMER_HAS,
    )
    proposed = {key: value for key, value in order.items() if key not in ("id", "number", "status", "created_at")}
    return json.dumps({"not_saved": NOT_THAT_ORDER if their_yes else NOT_SAVED, "order": proposed}, ensure_ascii=False)


def _says_yes(proposal: Proposal, message: Message, data: dict, their_yes: str) -> bool:
    """Whether ``their_yes`` are words the customer wrote after the order was proposed to them, and ``data`` is that order."""
    if proposal.told_at is None or not their_yes.strip():
        return False
    since = Message.objects.filter(
        conversation_id=message.conversation_id,
        direction=Message.Direction.INBOUND,
        created_at__gt=proposal.told_at,
        created_at__lte=message.created_at,
    )
    wrote = _plain(" ".join(since.order_by("created_at").values_list("body", flat=True)))
    return _plain(their_yes) in wrote and _same_order(proposal.arguments, data)


def _same_order(proposed: dict, data: dict) -> bool:
    def lines(order: dict) -> list:
        return sorted((str(line.get("product_id")), line.get("boxes")) for line in order.get("lines") or [])

    same_rest = all(data.get(key) in (None, "", proposed.get(key)) for key in ("delivery_date", "note"))
    return lines(proposed) == lines(data) and same_rest


def _plain(text: str) -> str:
    return " ".join(text.casefold().split())


def _worked_out(talk: Talk, name: str, data: dict, accepted: Proposal | None) -> tuple[str, str | None, bool]:
    """The order of ``data`` as its app makes it today: what the model hears of it, its total (``None`` when it cannot be
    made) and whether it is kept, only when it comes to what ``accepted`` said."""
    content, total, kept = "", None, False
    try:
        with atomic():
            outcome = acting.run(talk.ctx.scope, talk.task, name, json.dumps(data, ensure_ascii=False))
            content = outcome.content
            if outcome.outcome != "ok":
                raise _NotKept
            content = rules.told(name, content)
            total = str(json.loads(content)["total_amount"])
            kept = accepted is not None and accepted.total == total
            if not kept:
                raise _NotKept
    except _NotKept:
        pass
    return content, total, kept
