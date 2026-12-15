"""The team's writes on a conversation: reading it, which reads it for the whole team and calls off the email to the
team that was waiting, and closing or reopening it."""

from live.context import OperationContext
from live.operations import INTERNAL, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.queries.conversations import REPLY, conversation_out, find_conversation
from apps.chat.schemas import ConversationRef
from apps.chat.schemas.conversations import ConversationOut, SetStatusIn


# Not an assistant tool (see chat.settings.get).
@operation(
    "chat.conversation.read",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=ConversationRef,
    output=ConversationOut,
    ai=INTERNAL,
)
def read(ctx: OperationContext, data: ConversationRef) -> dict:
    row = find_conversation(data.conversation_id, lock=True)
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
        "description": "Not an assistant tool: closes or reopens a conversation of the business's chat; a person of "
        "the team does it, never the assistant or an automation alone.",
        "risk": "high",
    },
)
def set_status(ctx: OperationContext, data: SetStatusIn) -> dict:
    row = find_conversation(data.conversation_id, lock=True)
    if row.status != data.status:
        row.status = data.status
        row.save(update_fields=["status", "updated_at"])
        record_event(ctx, events.STATUS_CHANGED, {"id": str(row.id), "status": row.status})
    return conversation_out(ctx, row)
