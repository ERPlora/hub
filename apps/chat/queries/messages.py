"""A conversation's messages as the chat shows them, the customer's and the team's, by pages."""

from uuid import UUID

from django.db.models import Prefetch, Q

from apps.chat.models import PREVIEW_LENGTH, Attachment, Conversation, Message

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


def messages_page(conversation: Conversation, before: UUID | None, limit: int) -> dict:
    """The ``limit`` newest messages of ``conversation`` older than ``before`` (all, without it), oldest first."""
    rows = Message.objects.filter(conversation=conversation)
    if before is not None:
        oldest = rows.filter(pk=before).values("created_at", "id").first()
        if oldest is None:
            return {"messages": [], "has_more": False}
        rows = rows.filter(Q(created_at__lt=oldest["created_at"]) | Q(created_at=oldest["created_at"], id__lt=oldest["id"]))
    files = Prefetch("attachments", queryset=Attachment.objects.order_by("id"))
    found = list(rows.order_by("-created_at", "-id").prefetch_related(files)[: limit + 1])
    return {"messages": [message_out(row) for row in reversed(found[:limit])], "has_more": len(found) > limit}
