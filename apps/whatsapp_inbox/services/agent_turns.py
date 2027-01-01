"""The agent's turn in a conversation (WHATSAPP_INBOX-F20): each message of the customer is handed to it after its COMMIT,
one turn at a time per conversation.

A turn is claimed under a lease kept in the business's database, so a second one waits: a message that arrives meanwhile
is answered when the first ends, in the order they were written. Nothing is locked while the model thinks. What a turn
asked for and got is kept with it, so one cut half-way goes on where it was and repeats nothing."""

import datetime as dt
import uuid
from dataclasses import asdict
from uuid import UUID

from django.db.models import QuerySet
from django.utils import timezone, translation
from live.context import OperationContext, Scope, system_context
from live.errors import OperationError
from live.operations import get, operation

from apps.agent import acting, turn as agent
from apps.agent.gateway import Call, Failed, Said
from apps.agent.task import Conversation as Asked
from apps.agent.task import Task
from apps.whatsapp_inbox import agent_words as words
from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox import customer_rules as rules
from apps.whatsapp_inbox.models.agent import AgentTurn, Proposal
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.queries.agent_turns import left_to_do
from apps.whatsapp_inbox.queries.channel import channel, send_blocked
from apps.whatsapp_inbox.queries.conversations import display_name
from apps.whatsapp_inbox.queries.proposals import ACTIONS, stands, to_tell, waiting
from apps.whatsapp_inbox.queries.reads import RECEIVE
from apps.whatsapp_inbox.queries.settings import answers_by_itself
from apps.whatsapp_inbox.queries.turns import earlier_turns, turn_of
from apps.whatsapp_inbox.schemas.agent_turns import (
    ClaimedOut,
    DueIn,
    FinishedOut,
    FinishIn,
    HeardOut,
    HearIn,
    ResumedOut,
    RoundIn,
    RoundOut,
    TurnRefIn,
)
from apps.whatsapp_inbox.schemas.auto_reply import AutoReplyIn
from apps.whatsapp_inbox.schemas.fields import ConversationRefIn
from base import operations_told
from base.apps_on import active_apps
from base.queries.catalog_images import business_language

from .agent_calls import heard
from .auto_reply import send_auto_reply
from .conversations import flag
from .proposals import Talk

APP = "whatsapp_inbox"
#: How long a turn holds the conversation without a word of it: a few tries of the model's door.
LEASE = dt.timedelta(minutes=10)
#: The times a turn is begun; one more and the customer gets the apology.
MOST_ATTEMPTS = 3


def attend(scope: Scope, conversation_id: UUID) -> None:
    """Answer what waits in the conversation, one turn after another; nothing when another process is at it."""
    system, ref = system_context(scope), TurnRefIn(conversation_id=conversation_id)
    while (claimed := get("whatsapp_inbox.agent_turn.claim")(system, ref)).claimed:
        _answer(system, claimed, conversation_id)


def _answer(system: OperationContext, claimed: ClaimedOut, conversation_id: UUID) -> None:
    turn = {"conversation_id": conversation_id, "lease": claimed.lease}

    def work(_before: Asked, said: Said) -> Asked | None:
        calls = [asdict(call) for call in said.calls]
        data = RoundIn(**turn, text=said.text, calls=calls, continuation=said.continuation)
        went = get("whatsapp_inbox.agent_turn.round")(system, data)
        return Asked(went.messages, went.continuation) if went.go_on else None

    finish = get("whatsapp_inbox.agent_turn.finish")
    try:
        asked = Asked(claimed.messages, claimed.continuation)
        answer = agent.run(system.scope, Task(**claimed.task), asked, work=work)
    except Failed as failed:
        finish(system, FinishIn(**turn, failure=failed.code))
        return
    if answer is not None:
        finish(system, FinishIn(**turn, text=answer.text, also=answer.also))


def wait(conversation_id: UUID) -> None:
    """The conversation waits for a worker to begin its turn, unless one is at it: that one goes on with it."""
    now = timezone.now()
    idle = AgentTurn.objects.filter(conversation_id=conversation_id, waiting_since=None).exclude(lease_until__gt=now)
    idle.update(waiting_since=now)


def wake(ctx: OperationContext, conversation_id: UUID) -> None:
    """Hand the conversation to the agent once the running operation is committed."""
    wait(conversation_id)
    agent.after_commit(attend, ctx.scope, conversation_id)


@operation(
    "whatsapp_inbox.agent_turn.hear",
    kind="command",
    permission=RECEIVE,
    input=HearIn,
    output=HeardOut,
    ai={
        "description": "System only (the reaction to a message received): hands the agent what a customer just wrote, "
        "unless the business answers by hand, has no agent here or a person has the conversation.",
        "risk": "normal",
    },
)
def hear(ctx: OperationContext, data: HearIn) -> dict:
    if data.auto_reply_paused or not answers_by_itself() or not acting.works_in(ctx.scope, APP):
        return {"heard": False}
    message = _written().filter(pk=data.id).first()
    if message is None or message.conversation.needs_attention:
        return {"heard": False}
    if send_blocked(channel(ctx.scope)) is not None:
        flag(ctx, ConversationRefIn(id=message.conversation_id))
        return {"heard": False}
    AgentTurn.objects.get_or_create(conversation_id=message.conversation_id)
    turn = AgentTurn.objects.select_for_update().get(conversation_id=message.conversation_id)
    if turn.heard is not None and message.id <= turn.heard:
        return {"heard": False}  # this one, or a later one, was already handed to it
    turn.heard = message.id
    turn.save(update_fields=["heard", "updated_at"])
    wake(ctx, message.conversation_id)
    return {"heard": True}


def _written() -> QuerySet[Message]:
    """The messages a customer wrote something in, but the old chats connecting the number brought."""
    return (
        Message.objects.select_related("conversation__customer")
        .filter(
            direction=Message.Direction.INBOUND, source=Message.Source.LIVE, conversation__erased_at__isnull=True
        )
        .exclude(body="")
        .exclude(kind="reaction")
    )


@operation(
    "whatsapp_inbox.agent_turn.claim",
    kind="command",
    permission=RECEIVE,
    input=TurnRefIn,
    output=ClaimedOut,
    ai={
        "description": "System only: takes a conversation's turn for the agent, under a lease, with what it is told and "
        "may do; nothing when it is taken, or nothing in it waits for the agent.",
        "risk": "normal",
    },
)
def claim(ctx: OperationContext, data: TurnRefIn) -> dict:
    turn = AgentTurn.objects.select_for_update().filter(conversation_id=data.conversation_id).first()
    if turn is None or _taken(turn):
        return {"claimed": False}
    turn.waiting_since = None
    turn.telling = to_tell(turn.conversation_id).first()
    if turn.telling is None and turn.heard == turn.done:
        turn.save(update_fields=["waiting_since", "updated_at"])
        return {"claimed": False}
    message = _written().filter(conversation_id=turn.conversation_id).order_by("-created_at", "-id").first()
    turn.heard = turn.answering = message.id if message else turn.heard
    if message is None or not _may_write(ctx, turn, message.conversation):
        _end(turn)
        return {"claimed": False}
    turn.attempts += 1
    task = _task(ctx, turn)
    if task is None or turn.attempts > MOST_ATTEMPTS:
        _apologise(ctx, turn)
        _end(turn)
        return {"claimed": False}
    if not turn.messages:
        turn.messages = [{"role": "user", "content": _told(ctx, turn, message, task.language)}]
    turn.lease, turn.lease_until = uuid.uuid4(), timezone.now() + LEASE
    turn.save()
    return {
        "claimed": True,
        "lease": turn.lease,
        "task": asdict(task),
        "messages": turn.messages,
        "continuation": turn.continuation or None,
    }


def _taken(turn: AgentTurn) -> bool:
    return turn.lease_until is not None and turn.lease_until > timezone.now()


def _may_write(ctx: OperationContext, turn: AgentTurn, conversation: Conversation) -> bool:
    """Whether it may write in the conversation: never without the agent here; always to tell what the team said yes to;
    otherwise, while nobody of the team has it nor has to look at it."""
    return acting.works_in(ctx.scope, APP) and (turn.telling_id is not None or _may_answer(conversation))


def _may_answer(conversation: Conversation) -> bool:
    return answers_by_itself() and not conversation.needs_attention and not conversation.auto_reply_paused(clock.now())


def _task(ctx: OperationContext, turn: AgentTurn) -> Task | None:
    """What the agent works on in ``turn``; ``None`` when this image has no catalogue of operations. To tell what the
    team decided, it needs no operation."""
    language, active = business_language(ctx), active_apps(ctx.scope)
    names = [] if turn.telling_id else rules.offered(active)
    try:
        contracts = operations_told.current().contracts(names)
    except OperationError:
        return None
    return Task(
        app=APP,
        language=language,
        instructions=words.task(active),
        operations={name: rules.contract(name, contract) for name, contract in contracts.items()},
        also=words.ALSO,
    )


def _told(ctx: OperationContext, turn: AgentTurn, message: Message, language: str) -> str:
    """What the agent hears of the conversation; the one that starts it gets the thanks first."""
    with translation.override(language):
        history = earlier_turns(message)
        if turn.telling is not None:
            return f"{_heard(ctx, message, history, '')}\n\n{words.decided(_outcome(turn.telling))}"
        if not history:
            _sent(ctx, turn, str(words.THANKS))
        return _heard(ctx, message, history, stands(message.conversation_id))


def _heard(ctx: OperationContext, message: Message, history: str, proposals: str) -> str:
    public = get("whatsapp_inbox.public_info.get")
    shown = public(ctx, public.input())
    conversation = message.conversation
    return words.asked(
        who=(display_name(ctx, conversation), conversation.phone),
        message=turn_of(message),
        history=history,
        business=f"{shown.about}\n\n{shown.catalog}".strip(),
        proposals=proposals,
    )


def _outcome(proposal: Proposal) -> str:
    done = proposal.status == Proposal.Status.DONE
    how = "the team said yes and it is done" if done else "the team said yes, but it could not be done"
    return f"{ACTIONS[proposal.operation][0]}: {how}. {proposal.result}"


@operation(
    "whatsapp_inbox.agent_turn.round",
    kind="command",
    permission=RECEIVE,
    input=RoundIn,
    output=RoundOut,
    ai={
        "description": "System only: does what the agent asks for in its turn, for the customer of the conversation "
        "alone, and keeps what each call gave; once a person has the conversation, its turn ends there.",
        "risk": "normal",
    },
)
def do_round(ctx: OperationContext, data: RoundIn) -> dict:
    turn = _held(data.conversation_id, data.lease)
    message = _written().filter(pk=turn.answering).first() if turn else None
    if turn is None:
        return {"go_on": False}
    task = _task(ctx, turn)
    if message is None or task is None or not _may_write(ctx, turn, message.conversation):
        _end(turn)
        return {"go_on": False}
    calls = [Call(call.id, call.name, call.arguments) for call in data.calls]
    said = Said(data.text, tuple(calls), data.continuation)
    talk = Talk(ctx, task, message.conversation, message)
    with translation.override(task.language):
        results = [(call.id, heard(talk, call)) for call in calls]
    turn.messages = agent.with_results(Asked(turn.messages), said, results).messages
    turn.continuation = data.continuation or ""
    turn.lease_until = timezone.now() + LEASE
    turn.save()
    return {"go_on": True, "messages": turn.messages, "continuation": data.continuation}


@operation(
    "whatsapp_inbox.agent_turn.finish",
    kind="command",
    permission=RECEIVE,
    input=FinishIn,
    output=FinishedOut,
    ai={
        "description": "System only: ends the agent's turn: sends the customer its answer, or the apology when it gave "
        "none, and leaves the conversation needing attention when it could not answer; nothing when the business turns "
        "out to have no agent.",
        "risk": "normal",
    },
)
def finish(ctx: OperationContext, data: FinishIn) -> dict:
    turn = _held(data.conversation_id, data.lease)
    if turn is None:
        return {"sent": False}
    if data.failure in acting.NO_AGENT:
        sent = False  # the business knows from its settings; its customer hears nothing of it
    elif data.failure or not data.text.strip():
        sent = _apologise(ctx, turn)
    else:
        sent = _sent(ctx, turn, data.text, data.also.get(words.CATALOG, ""))
        if sent:
            waiting(turn.conversation_id, Proposal.Asks.CUSTOMER).filter(told_at=None).update(told_at=timezone.now())
        if sent and data.also.get(words.FOR_THE_TEAM):
            flag(ctx, ConversationRefIn(id=turn.conversation_id))
    _end(turn)
    return {"sent": sent}


def _held(conversation_id: UUID, lease: UUID) -> AgentTurn | None:
    """The turn, locked, while ``lease`` is still its own: another process took it over otherwise."""
    return AgentTurn.objects.select_for_update().filter(conversation_id=conversation_id, lease=lease).first()


def _end(turn: AgentTurn) -> None:
    """The turn is over: what it told, or the message it answered, is done with; one that came meanwhile waits."""
    if turn.telling is not None:
        turn.telling.told_at = timezone.now()
        turn.telling.save(update_fields=["told_at"])
    else:
        turn.done = turn.answering
    turn.telling = turn.answering = turn.lease = turn.lease_until = None
    turn.attempts, turn.messages, turn.continuation = 0, [], ""
    turn.save()


def _apologise(ctx: OperationContext, turn: AgentTurn) -> bool:
    """The fixed apology and the conversation left to the team; nothing when a person already has it."""
    with translation.override(business_language(ctx)):
        sent = _sent(ctx, turn, str(words.SORRY))
    if sent:
        flag(ctx, ConversationRefIn(id=turn.conversation_id))
    return sent


def _sent(ctx: OperationContext, turn: AgentTurn, text: str, catalog: str = "") -> bool:
    """Whether ``text`` went; when WhatsApp takes nothing now, the conversation is left to the team."""
    try:
        phone = turn.conversation.phone
        reply = AutoReplyIn(phone=phone, text=text, catalog=catalog, after_yes=turn.telling_id is not None)
        return send_auto_reply(ctx, reply).sent
    except OperationError:
        flag(ctx, ConversationRefIn(id=turn.conversation_id))
        return False


@operation(
    "whatsapp_inbox.agent_turn.resume",
    kind="command",
    permission=RECEIVE,
    input=DueIn,
    output=ResumedOut,
    ai={
        "description": "System only (the worker's scheduled task): hands the agent again the conversations whose turn was "
        "lost on its way or cut half-way.",
        "risk": "normal",
    },
)
def resume(ctx: OperationContext, data: DueIn) -> dict:
    due = list(left_to_do().filter(due_at__lte=timezone.now()).values_list("conversation_id", flat=True))
    for conversation_id in due:
        wake(ctx, conversation_id)
    return {"count": len(due)}
