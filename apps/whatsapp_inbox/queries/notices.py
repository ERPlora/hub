"""What the inbox tells: who waits for an answer, for the bell and the device (WHATSAPP_INBOX-F09), and what somebody
else assigned to a person (F07). A new message of an assigned conversation is told only to whoever has it."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.queries.conversations import AWAITING_REPLY, display_name
from apps.whatsapp_inbox.queries.reads import actor_id, live_conversations
from apps.whatsapp_inbox.schemas.conversations import AwaitingCountIn, AwaitingCountOut, NoticesIn, NoticesOut
from apps.whatsapp_inbox.schemas.notices import (
    AssignedCountIn,
    AssignedCountOut,
    AssignedNoticesIn,
    AssignedNoticesOut,
)
from base.inbox_notices import NOTICES_WINDOW, given_by_another, given_since, hears_new_messages


@operation(
    "whatsapp_inbox.conversation.count_awaiting_reply",
    kind="query",
    permission="whatsapp_inbox.view",
    input=AwaitingCountIn,
    output=AwaitingCountOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "how many WhatsApp conversations are awaiting a reply?",
                "how many chats still need our reply?",
                "count the conversations waiting for an answer",
            ),
            "es": (
                "¿cuántos chats de WhatsApp esperan que les respondamos?",
                "¿a cuánta gente le debemos una respuesta por WhatsApp?",
                "¿cuántas conversaciones siguen sin respuesta?",
            ),
        },
        "description": "How many WhatsApp customers are waiting for an answer from the business: open "
        "conversations whose last message is the customer's."
    },
)
def count_awaiting_reply(ctx: OperationContext, data: AwaitingCountIn) -> dict:
    """How many WhatsApp customers wait for an answer from the business: the open conversations that nobody has
    answered. Those are the ones whose last message is the customer's, or that are marked as needing a person."""
    return {"count": live_conversations().filter(AWAITING_REPLY).count()}


@operation(
    "whatsapp_inbox.conversation.notices",
    kind="query",
    permission="whatsapp_inbox.view",
    input=NoticesIn,
    output=NoticesOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "who has written to us on WhatsApp lately?",
                "any WhatsApp notices from customers waiting?",
                "what did the last people who wrote on WhatsApp say?",
            ),
            "es": (
                "¿quién nos ha escrito últimamente por WhatsApp?",
                "¿hay avisos de WhatsApp de gente esperando?",
                "¿qué dijeron los últimos que escribieron por WhatsApp?",
            ),
        },
        "description": "The WhatsApp customers left waiting for an answer lately, the newest first: who, what she "
        "wrote last and when (each new message of hers is news again). Only the conversations nobody has and the "
        "caller's own: another person's are told to that person."
    },
)
def notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """The WhatsApp customers who wrote since a moment and still wait for an answer, the newest first. Only those of
    the conversations nobody has and of the caller's own. It is what a device's notices are made of; without since,
    the last 24 hours."""
    since = data.since or clock.now() - NOTICES_WINDOW
    rows = (
        live_conversations()
        .filter(AWAITING_REPLY, hears_new_messages(actor_id(ctx), "last_inbound_at"), last_inbound_at__gte=since)
        .select_related("customer")
        .order_by("-last_inbound_at", "-id")[: data.limit]
    )
    return {
        "rows": [
            {
                "id": row.id,
                "at": row.last_inbound_at,
                "display_name": display_name(ctx, row),
                "last_message_preview": row.last_message_preview,
            }
            for row in rows
        ]
    }


# Not an assistant tool: the bell's count, which leads to the inbox filtered by «Assigned to: Me».
@operation(
    "whatsapp_inbox.conversation.count_assigned",
    kind="query",
    permission="whatsapp_inbox.view",
    input=AssignedCountIn,
    output=AssignedCountOut,
    ai=INTERNAL,
)
def count_assigned(ctx: OperationContext, data: AssignedCountIn) -> dict:
    return {"count": live_conversations().filter(AWAITING_REPLY, given_by_another(actor_id(ctx))).count()}


# Not an assistant tool: the device's notices of what somebody else assigned to a person.
@operation(
    "whatsapp_inbox.conversation.assigned_notices",
    kind="query",
    permission="whatsapp_inbox.view",
    input=AssignedNoticesIn,
    output=AssignedNoticesOut,
    ai=INTERNAL,
)
def assigned_notices(ctx: OperationContext, data: AssignedNoticesIn) -> dict:
    """Each conversation somebody else assigned to the caller since ``data.since``, by the instant it was assigned: the
    device tells each (conversation, instant) once, so assigned to them again is told again."""
    since = data.since or clock.now() - NOTICES_WINDOW
    rows = (
        live_conversations()
        .filter(given_since(actor_id(ctx), since))
        .select_related("customer")
        .order_by("-assigned_at", "-id")[: data.limit]
    )
    return {
        "rows": [
            {
                "id": row.id,
                "at": row.assigned_at,
                "display_name": display_name(ctx, row),
                "last_message_preview": row.last_message_preview,
            }
            for row in rows
        ]
    }
