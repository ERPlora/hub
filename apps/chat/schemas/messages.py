"""Schemas of a conversation's messages, as the chat page and the team's window send and read them: their text, their
photos and files in base64, and who wrote them."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _, gettext_noop
from django.utils.translation import ngettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.chat.schemas import ConversationRefIn
from base.schemas.assistant import A_HANDED_FILE, AN_ATTACHED_FILE
from base.schemas.base64_files import Base64Data, size_of
from base.who_acted import PersonName

#: What one message takes: 5 files, 20 MB in all.
MAX_FILES = 5
MAX_BYTES = 20 * 1024 * 1024

EMPTY_MESSAGE = _("Write a message or attach a file.")
TOO_MANY_FILES = ngettext_lazy(
    "Up to %(count)d file and %(mb)d MB in all.", "Up to %(count)d files and %(mb)d MB in all.", "count"
)


def _within_a_message(files: list) -> list:
    if len(files) > MAX_FILES or sum(size_of(file.data) for file in files) > MAX_BYTES:
        raise ValueError(str(TOO_MANY_FILES % {"count": MAX_FILES, "mb": MAX_BYTES // (1024 * 1024)}))
    return files


def refuse_empty(text: str, files: list) -> None:
    """A message says something: some text or a file."""
    if not text.strip() and not files:
        raise ValueError(str(EMPTY_MESSAGE))


class FileIn(Schema):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)] = Field(
        description="The file's name."
    )
    content_type: str = Field("application/octet-stream", max_length=255, description="Its type (image/jpeg).")
    data: Base64Data = Field(title=gettext_noop("File"),
        description="The file, in base64; from the assistant, the name of the one the person attached.",
        json_schema_extra=AN_ATTACHED_FILE,
    )


#: The photos and files of one message.
Files = Annotated[list[FileIn], AfterValidator(_within_a_message)]


class FileOut(Schema):
    id: UUID = Field(description="The file.")
    name: str = Field(description="Its name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size in bytes.")


class MessageOut(Schema):
    id: UUID = Field(description="The message.")
    author: Literal["customer", "agent"] = Field(
        description="Who wrote it: the customer or the business.",
        json_schema_extra={"choices_of": "chat.message_author"},
    )
    author_name: PersonName = Field(description="The name of whoever answered for the business; empty for the customer.")
    text: str = Field(description="What they wrote.")
    created_at: dt.datetime = Field(description="When.")
    attachments: list[FileOut] = Field(description="Its photos and files.")


class MessagesIn(ConversationRefIn):
    before: UUID | None = Field(None, description="The oldest message already shown, for the earlier ones.")
    limit: int = Field(50, ge=1, le=100, description="How many messages, at most 100.")


class MessagesOut(Schema):
    messages: list[MessageOut] = Field(description="Oldest first.")
    has_more: bool = Field(description="Whether there are earlier messages.")


class AttachmentIn(ConversationRefIn):
    attachment_id: UUID = Field(description="The file, as the messages list it.")


class AttachmentOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.", json_schema_extra=A_HANDED_FILE)
