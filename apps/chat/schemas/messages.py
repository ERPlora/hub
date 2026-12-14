"""Schemas of a conversation's messages, as the chat page and the team's window send and read them: their text, their
photos and files in base64, and who wrote them."""

import base64
import binascii
import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints

from apps.chat.schemas import ConversationRef

#: What one message takes: 5 files, 20 MB in all.
MAX_FILES = 5
MAX_BYTES = 20 * 1024 * 1024

EMPTY_MESSAGE = _("Write a message or attach a file.")
FILE_UNREADABLE = _("This file could not be read.")
TOO_MANY_FILES = ngettext_lazy(
    "Up to %(count)d file and %(mb)d MB in all.", "Up to %(count)d files and %(mb)d MB in all.", "count"
)


def _decodable(value: str) -> str:
    try:
        base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError(str(FILE_UNREADABLE)) from None
    return value


def size_of(data: str) -> int:
    """The bytes the base64 ``data`` holds, without decoding it."""
    return len(data) * 3 // 4 - data[-2:].count("=")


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
    data: Annotated[str, AfterValidator(_decodable)] = Field(description="The file, in base64.")


#: The photos and files of one message.
Files = Annotated[list[FileIn], AfterValidator(_within_a_message)]


class FileOut(Schema):
    id: UUID = Field(description="The file.")
    name: str = Field(description="Its name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size in bytes.")


class MessageOut(Schema):
    id: UUID = Field(description="The message.")
    author: Literal["customer", "agent"] = Field(description="Who wrote it: the customer or the business.")
    author_name: str = Field(description="The name of whoever answered for the business; empty for the customer.")
    text: str = Field(description="What they wrote.")
    created_at: dt.datetime = Field(description="When.")
    attachments: list[FileOut] = Field(description="Its photos and files.")


class MessagesIn(ConversationRef):
    before: UUID | None = Field(None, description="The oldest message already shown, for the earlier ones.")
    limit: int = Field(50, ge=1, le=100, description="How many messages, at most 100.")


class MessagesOut(Schema):
    messages: list[MessageOut] = Field(description="Oldest first.")
    has_more: bool = Field(description="Whether there are earlier messages.")


class AttachmentIn(ConversationRef):
    attachment_id: UUID = Field(description="The file, as the messages list it.")


class AttachmentOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.")
