"""Schemas of the chat page: what it sends and reads through the Hub's public door, as nobody signed in. Its device's
cookie goes with every call; a conversation is named by its id, and only the device that holds it gets it."""

import base64
import binascii
import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import ngettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, AwareDatetime, StringConstraints, model_validator
from pydantic.json_schema import SkipJsonSchema

from apps.chat.schemas import CONVERSATION_ID, ConversationRef
from apps.customer.schemas.fields import Email
from base.public_recaptcha import RecaptchaIn

#: What one message takes: 5 files, 20 MB in all.
MAX_FILES = 5
MAX_BYTES = 20 * 1024 * 1024
#: A link's key, as ``keys.key_for`` writes it, with room to spare.
KEY_LENGTH = 64

EMPTY_MESSAGE = _("Write a message or attach a file.")
# Says nothing of why: a robot learns nothing, and a person still has a way to write.
NOT_TAKEN = _("We could not take this message. Try again in a few minutes.")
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


class FileIn(Schema):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)] = Field(
        description="The file's name."
    )
    content_type: str = Field("application/octet-stream", max_length=255, description="Its type (image/jpeg).")
    data: Annotated[str, AfterValidator(_decodable)] = Field(description="The file, in base64.")


class PublicPageOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    logo_url: str = Field(description="Where the business's own address serves its logo; empty = none.")
    privacy_policy_url: str = Field(description="The privacy policy the first message links to.")
    open: bool = Field(description="Whether customers can write.")
    website_button: bool = Field(description="Whether the website shows the chat's button: open and switched on.")
    website_url: str = Field(description="The business's published website; empty without one.")


class PublicFileOut(Schema):
    id: UUID = Field(description="The file.")
    name: str = Field(description="Its name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size in bytes.")


class PublicMessageOut(Schema):
    id: UUID = Field(description="The message.")
    author: Literal["customer", "agent"] = Field(description="Who wrote it: the customer or the business.")
    author_name: str = Field(description="The name of whoever answered for the business; empty for the customer.")
    text: str = Field(description="What they wrote.")
    created_at: dt.datetime = Field(description="When.")
    attachments: list[PublicFileOut] = Field(description="Its photos and files.")


class PublicConversationOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    started_at: dt.datetime = Field(description="When it started.")
    last_message_at: dt.datetime = Field(description="When its last message was written.")
    last_message_preview: str = Field(description="The start of its last message.")


class PublicConversationsOut(Schema):
    conversations: list[PublicConversationOut] = Field(description="This device's, the newest message first.")


class PublicMessagesIn(ConversationRef):
    before: UUID | None = Field(None, description="The oldest message already shown, for the earlier ones.")
    limit: int = Field(50, ge=1, le=100, description="How many messages, at most 100.")


class PublicMessagesOut(Schema):
    messages: list[PublicMessageOut] = Field(description="Oldest first.")
    has_more: bool = Field(description="Whether there are earlier messages.")


class PublicSendIn(RecaptchaIn):
    conversation_id: UUID | None = Field(None, description="The conversation; none for the first message of a new one.")
    email: Email = Field("", description="The customer's email, with the first message of a conversation.")
    text: str = Field("", max_length=100_000, description="What the customer writes.")
    attachments: Annotated[list[FileIn], AfterValidator(_within_a_message)] = Field(
        default_factory=list, description="Photos or files: 5 at most, 20 MB in all."
    )
    client_key: UUID = Field(
        description="The page's own key of this message, the same on a retry: it is kept once.",
        json_schema_extra={"attempt_key": True},
    )
    # Out of the OpenAPI: only the page's form sends it, and a person leaves it empty.
    website: SkipJsonSchema[object] = Field("", description="The form's hidden field: empty, or the message is refused.")

    @model_validator(mode="after")
    def _a_message(self):
        if self.website:
            raise ValueError(str(NOT_TAKEN))
        if not self.text.strip() and not self.attachments:
            raise ValueError(str(EMPTY_MESSAGE))
        return self


class PublicSentOut(Schema):
    conversation_id: UUID = Field(description="The conversation, for the next messages.")
    message: PublicMessageOut = Field(description="The message as the chat shows it.")


class PublicOpenIn(Schema):
    key: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=KEY_LENGTH)] = Field(
        description="The key an email's link carries."
    )


class PublicOpenOut(Schema):
    conversation_id: UUID = Field(description="The conversation the link opens, now held by this device.")


class PublicAttachmentIn(ConversationRef):
    attachment_id: UUID = Field(description="The file, as the messages list it.")


class PublicAttachmentOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.")


class PublicReadIn(ConversationRef):
    until: AwareDatetime = Field(description="When the newest answer of the business the page showed was written.")


class PublicReadOut(Schema):
    seen_until: dt.datetime | None = Field(description="Up to when the customer has seen the business's answers.")
