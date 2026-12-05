"""Schemas of a message the business's chat leaves in the inbox: its visitor's, kept as an email received."""

from typing import Annotated
from uuid import UUID

from django.utils.translation import ngettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.customer.schemas.fields import Email

from .sending import AttachmentIn, size_of

#: What the chat takes of its visitor in one message: 5 files, 20 MB in all.
CHAT_FILES = 5
CHAT_BYTES = 20 * 1024 * 1024

TOO_MANY = ngettext_lazy(
    "Up to %(count)d file and %(mb)d MB in all.", "Up to %(count)d files and %(mb)d MB in all.", "count"
)


def _within_the_chats(files: list[AttachmentIn]) -> list[AttachmentIn]:
    if len(files) > CHAT_FILES or sum(size_of(file.data) for file in files) > CHAT_BYTES:
        raise ValueError(str(TOO_MANY % {"count": CHAT_FILES, "mb": CHAT_BYTES // (1024 * 1024)}))
    return files


class ReceiveIn(Schema):
    account_id: UUID = Field(description="The chat's account.")
    conversation_id: UUID | None = Field(None, description="Its conversation; none for the visitor's first message.")
    from_name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = Field(
        "", description="The visitor's name."
    )
    from_address: Email = Field(description="The visitor's email.")
    subject: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = Field(
        "", description="The subject, in the first message; later ones keep the conversation's."
    )
    text: str = Field("", max_length=100_000, description="What the visitor wrote.")
    attachments: Annotated[list[AttachmentIn], AfterValidator(_within_the_chats)] = Field(
        default_factory=list, description="The visitor's files: 5 at most, 20 MB in all."
    )
    reply_footer: str = Field(
        "",
        max_length=2000,
        description="The text every reply from the Hub in this conversation carries at its end (the link to go on in "
        "the chat), in the visitor's language; empty keeps the one it had.",
    )
    client_key: UUID = Field(
        description="The chat's own key of this message, the same on a retry: it is kept once.",
        json_schema_extra={"attempt_key": True},
    )


class ReceiveOut(Schema):
    conversation_id: UUID = Field(description="Its conversation.")
    message_id: UUID = Field(description="The email it is kept as.")
