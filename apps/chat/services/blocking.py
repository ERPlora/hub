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
from apps.chat.schemas import ConversationRefIn
from apps.chat.schemas.conversations import ConversationOut


@operation(
    "chat.conversation.block",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut).
    permission=REPLY,
    input=ConversationRefIn,
    output=ConversationOut,
    ai={
        "description": "Blocks a visitor of the business's website, by their name or email: neither they nor whoever "
        "gives their email reaches the team there again, until unblocked. What they said stays.",
        "risk": "high",
        "check": "chat.conversation.get",
        "asks": {
            "en": ("block Noelia in the website chat", "stop Noelia from writing in the website chat"),
            "es": ("bloquea a Noelia en el chat de la web", "que Noelia no pueda escribir más en el chat de la web"),
        },
    },
)
def block(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Blocks a chat conversation's customer by their email: neither they nor whoever gives that email can write on the
    chat page until it is unblocked.

    The conversation is named by its id or by the customer's name or email. It and its messages stay, and the team still
    reads and answers it; chat.conversation.unblock undoes it."""
    row = find_conversation(ctx, data, lock=True)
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
    input=ConversationRefIn,
    output=ConversationOut,
    ai={
        "description": "Unblocks a visitor of the business's website, by their name or email: they can reach the team "
        "there again.",
        "risk": "high",
        "check": "chat.conversation.get",
        "asks": {
            "en": ("unblock Noelia in the website chat", "let Noelia write in the website chat again"),
            "es": ("desbloquea a Noelia en el chat de la web", "deja que Noelia vuelva a escribir en el chat de la web"),
        },
    },
)
def unblock(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Unblocks the email of a chat conversation's customer, named by the conversation's id or by their name or email,
    so that they can write on the chat page again.

    It undoes chat.conversation.block; an email that is not blocked stays as it is."""
    row = find_conversation(ctx, data, lock=True)
    removed, _by_model = blocks_of(row.email).delete()
    if removed:
        record_event(ctx, events.CONVERSATION_UNBLOCKED, {"id": str(row.id)})
    row.blocked = False
    return conversation_out(ctx, row)
