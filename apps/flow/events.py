"""Events of the flow app (``flow.<entity>.<fact>``) and its reaction to every other app's events.

services/ records them in the outbox, in the command's transaction; live.py names the ones that re-run
each live query. They carry ids (and a run's status), never a name or what an event brought.

Reactions: flow is the one app that listens to EVERY event (FLOW-F21): each one may start the
automations of the business that wait for it. The outbox relay (in the worker) hands each delivered
event to ``react`` with its id and its actor; ``flow.run.react`` runs as the system, in its own
transaction, and starts at most one run per automation and event, so a repeated delivery changes
nothing. Its own events start no automation; the one it hears is ``flow.run.parked``: a run parked on a
«Call another system» step gets its call made by the worker (``flow.run.call``, FLOW-F27), never inside
the request that parked it. A card whose personal data Customers erased (``customer.customer.erased``,
CUSTOMER-F16), or a conversation the WhatsApp inbox erased (WHATSAPP_INBOX-F10), first stops the runs that
could still go on with her data and makes them forget it (``flow.customer.erase``), in the same transaction,
and then starts what waits for that event.
"""

from typing import Any
from uuid import UUID

from live.context import Scope, system_context
from live.operations import get

FLOW_CREATED = "flow.flow.created"
FLOW_UPDATED = "flow.flow.updated"
FLOW_ENABLED = "flow.flow.enabled"
FLOW_PAUSED = "flow.flow.paused"
FLOW_GRANTED = "flow.flow.granted"
FLOW_DELETED = "flow.flow.deleted"
RUN_STARTED = "flow.run.started"
RUN_PARKED = "flow.run.parked"
RUN_RESUMED = "flow.run.resumed"
RUN_FINISHED = "flow.run.finished"
DRAFT_PROPOSED = "flow.draft.proposed"
DRAFT_USED = "flow.draft.used"
DRAFT_DISMISSED = "flow.draft.dismissed"
SECRET_SAVED = "flow.secret.saved"
SECRET_DELETED = "flow.secret.deleted"
QUESTION_ASKED = "flow.question.asked"
QUESTION_ANSWERED = "flow.question.answered"
QUESTION_EXPIRED = "flow.question.expired"

# Other apps' events (their WORKBOOKs fix the payloads).
CUSTOMER_ERASED = "customer.customer.erased"
CONVERSATION_ERASED = "whatsapp_inbox.conversation.erased"

FLOW_EVENTS = [
    FLOW_CREATED,
    FLOW_UPDATED,
    FLOW_ENABLED,
    FLOW_PAUSED,
    FLOW_GRANTED,
    FLOW_DELETED,
]
RUN_EVENTS = [RUN_STARTED, RUN_PARKED, RUN_RESUMED, RUN_FINISHED]
DRAFT_EVENTS = [DRAFT_PROPOSED, DRAFT_USED, DRAFT_DISMISSED]
SECRET_EVENTS = [SECRET_SAVED, SECRET_DELETED]
QUESTION_EVENTS = [QUESTION_ASKED, QUESTION_ANSWERED, QUESTION_EXPIRED]
#: What changes which questions wait for an answer (FLOW-F40): a run cancelled closes its own and records only its end.
WAITING_EVENTS = [*QUESTION_EVENTS, RUN_FINISHED]
ALL = [*FLOW_EVENTS, *RUN_EVENTS, *DRAFT_EVENTS, *SECRET_EVENTS, *QUESTION_EVENTS]

#: Any event, as ``live.live_registry.ALL_EVENTS`` names it.
ANY_EVENT = "*"
#: Event → the operation of this app that reacts to it: every event of another app, its own parked runs and,
#: before the automations it starts, an erased card or an erased WhatsApp conversation.
REACTIONS = {
    ANY_EVENT: "flow.run.react",
    RUN_PARKED: "flow.run.call",
    CUSTOMER_ERASED: "flow.customer.erase",
    CONVERSATION_ERASED: "flow.customer.erase",
}


def react(
    scope: Scope,
    name: str,
    payload: dict[str, Any],
    *,
    event_id: UUID | str,
    actor: str = "",
):
    """Start, as the system, the automations of ``scope`` that wait for the event ``name``; an erased card
    or WhatsApp conversation first stops the runs that keep her data (``flow.customer.erase``).

    ``None`` for flow's own events, which no automation waits for.
    """
    if name.startswith("flow."):
        return None
    if name in (CUSTOMER_ERASED, CONVERSATION_ERASED):
        forget = get(REACTIONS[name])
        forget(system_context(scope), forget.input.model_validate(payload))
    reaction = get(REACTIONS[ANY_EVENT])
    data = reaction.input.model_validate(
        {"event_id": event_id, "event": name, "payload": payload, "actor": actor}
    )
    return reaction(system_context(scope), data)


def deliver(event):
    """Hands an outbox event (``live.models.OutboxEvent``) to its reaction, as the relay does: a parked run to
    ``flow.run.call``, any other app's event to ``react``."""
    scope = Scope(event.scope_kind, event.scope_key)
    if event.name == RUN_PARKED:
        call = get(REACTIONS[RUN_PARKED])
        return call(system_context(scope), call.input.model_validate({"id": event.payload["id"]}))
    return react(
        scope,
        event.name,
        event.payload,
        event_id=event.id,
        actor=event.actor,
    )
