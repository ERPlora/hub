"""The team's writes on a conversation: reading it, which reads it for the whole team and calls off the email to the
team that was waiting, and closing or reopening it."""

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.queries.conversations import REPLY, conversation_out, find_conversation
from apps.chat.schemas import ConversationRefIn
from apps.chat.schemas.conversations import ConversationOut, SetStatusIn


@operation(
    "chat.conversation.read",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=ConversationRefIn,
    output=ConversationOut,
    ai={
        "description": "Marks what a visitor of the business's website wrote as read for the whole team, by their name "
        "or email: the bell counts it no more. The visitor is told nothing.",
        "risk": "normal",
        "check": "chat.conversation.get",
        "asks": {
            "en": ("mark Noelia's website chat as read", "Noelia's website chat is dealt with, mark it read"),
            "es": ("marca como leído el chat de la web de Noelia", "lo de Noelia en el chat de la web ya está leído, márcalo"),
        },
    },
)
def read(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Marks a chat conversation as read for the whole team: the bell stops counting it and the waiting email to the
    team is called off.

    It is named by its id or by the customer's name or email. The customer is told nothing; their next message makes it
    unread again."""
    row = find_conversation(ctx, data, lock=True)
    if row.unread_since is not None or row.team_alerted_at is not None:
        # The next unread message alerts the team again.
        row.unread_since = row.team_alerted_at = None
        row.team_alert_keys = []
        row.save(update_fields=["unread_since", "team_alerted_at", "team_alert_keys", "updated_at"])
        record_event(ctx, events.CONVERSATION_READ, {"id": str(row.id)})
    return conversation_out(ctx, row)


@operation(
    "chat.conversation.set_status",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=SetStatusIn,
    output=ConversationOut,
    ai={
        "description": "Closes the thread with a visitor of the business's website, or opens it again, by their name or "
        "email. The visitor is told nothing, and writing again opens it by itself.",
        "does": ("close",),
        "check": "chat.conversation.get",
        "asks": {
            "en": ("close Noelia's website chat", "reopen Noelia's website chat"),
            "es": ("cierra el chat de la web de Noelia", "reabre el chat de la web de Noelia"),
        },
        "risk": "high",
    },
)
def set_status(ctx: OperationContext, data: SetStatusIn) -> dict:
    """Closes a chat conversation when it is done, or opens it again, named by its id or by the customer's name or
    email.

    The customer is told nothing, and their next message opens it by itself; an answer of the team leaves it as it
    is."""
    row = find_conversation(ctx, data, lock=True)
    if row.status != data.status:
        row.status = data.status
        row.save(update_fields=["status", "updated_at"])
        record_event(ctx, events.STATUS_CHANGED, {"id": str(row.id), "status": row.status})
    return conversation_out(ctx, row)
