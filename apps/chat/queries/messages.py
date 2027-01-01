"""A conversation's messages as the chat shows them, the customer's and the team's, by pages; the team reads those of
any conversation."""

from uuid import UUID

from django.db.models import Prefetch, Q
from live.context import OperationContext
from live.operations import AI, operation

from apps.chat.models import PREVIEW_LENGTH, Attachment, Conversation, Message
from apps.chat.queries.conversations import REPLY, find_conversation
from apps.chat.schemas.messages import MessagesIn, MessagesOut

#: Who wrote a message, as the chat's window says it.
AUTHORS = {Message.Author.CUSTOMER: "customer", Message.Author.TEAM: "agent"}


def preview(text: str, names: list[str]) -> str:
    """What the list says of a message: the start of its text on one line, or the names of its files."""
    return (" ".join(text.split()) or ", ".join(names))[:PREVIEW_LENGTH]


def message_out(message: Message) -> dict:
    return {
        "id": message.id,
        "author": AUTHORS[message.author],
        "author_name": message.author_name,
        "text": message.text,
        "created_at": message.created_at,
        "attachments": [
            {"id": file.id, "name": file.name, "content_type": file.content_type, "size": file.size}
            for file in message.attachments.all()
        ],
    }


def messages_page(conversation: Conversation, before: UUID | None, limit: int, only: Q | None = None) -> dict:
    """The ``limit`` newest messages of ``conversation`` older than ``before`` (all, without it), oldest first, of those
    ``only`` takes."""
    rows = Message.objects.filter(only or Q(), conversation=conversation)
    if before is not None:
        oldest = rows.filter(pk=before).values("created_at", "id").first()
        if oldest is None:
            return {"messages": [], "has_more": False}
        rows = rows.filter(Q(created_at__lt=oldest["created_at"]) | Q(created_at=oldest["created_at"], id__lt=oldest["id"]))
    files = Prefetch("attachments", queryset=Attachment.objects.order_by("id"))
    found = list(rows.order_by("-created_at", "-id").prefetch_related(files)[: limit + 1])
    return {"messages": [message_out(row) for row in reversed(found[:limit])], "has_more": len(found) > limit}


@operation(
    "chat.message.list",
    kind="query",
    permission=REPLY,
    input=MessagesIn,
    output=MessagesOut,
    ai=AI(
        description="The chat of a visitor of the business's website with the team, whole, by the visitor's name or "
        "email, oldest first: each text with its author, when it was sent, and its photos and files. Reading it "
        "here does not mark it as read.",
        asks={
            "en": (
                "what did Noelia write in the website chat?",
                "read me Noelia's website chat",
            ),
            "es": (
                "¿qué ha escrito Noelia en el chat de la web?",
                "léeme el chat de la web de Noelia",
            ),
        },
    ),
)
def message_list(ctx: OperationContext, data: MessagesIn) -> dict:
    """Reads the messages of one chat conversation, oldest first: each with its author, when it was written, its text
    and its files.

    The conversation is named by its id or by the customer's name or email, and the earlier messages come by pages with
    before. Reading them does not mark the conversation as read; a file's content is chat.attachment.get."""
    return messages_page(find_conversation(ctx, data), data.before, data.limit)
