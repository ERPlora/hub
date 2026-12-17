"""Blocking a visitor from their conversation (CHAT-F22), and unblocking them from it: the conversation's email is kept
with who blocked it and when, and neither its conversations nor whoever gives it write on the chat page any more. The
team still sees and answers the conversation."""

from live.context import OperationContext
from live.operations import operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import BlockedEmail
from apps.chat.queries.blocking import blocks_of
from apps.chat.queries.conversations import REPLY, conversation_out, find_conversation
from apps.chat.schemas import ConversationRef
from apps.chat.schemas.conversations import ConversationOut

A_PERSON_DECIDES = {
    "description": "Not an assistant tool: blocks or unblocks a visitor of the business's chat; a person of the team "
    "does it, never the assistant or an automation alone.",
    "risk": "high",
}


@operation(
    "chat.conversation.block",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=ConversationRef,
    output=ConversationOut,
    ai=A_PERSON_DECIDES,
)
def block(ctx: OperationContext, data: ConversationRef) -> dict:
    row = find_conversation(data.conversation_id, lock=True)
    email = row.email.strip()
    # Another conversation of the same email may block it at the same moment: the email is kept once.
    _kept, created = BlockedEmail.objects.get_or_create(
        email__iexact=email, defaults={"email": email, "blocked_by": str(ctx.actor or "")}
    )
    if created:
        record_event(ctx, events.CONVERSATION_BLOCKED, {"id": str(row.id)})
    row.blocked = True
    return conversation_out(ctx, row)


@operation(
    "chat.conversation.unblock",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=ConversationRef,
    output=ConversationOut,
    ai=A_PERSON_DECIDES,
)
def unblock(ctx: OperationContext, data: ConversationRef) -> dict:
    row = find_conversation(data.conversation_id, lock=True)
    removed, _by_model = blocks_of(row.email).delete()
    if removed:
        record_event(ctx, events.CONVERSATION_UNBLOCKED, {"id": str(row.id)})
    row.blocked = False
    return conversation_out(ctx, row)
