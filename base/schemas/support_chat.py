"""Schemas of the support chat (``base.support.send``, ``messages``, ``read``, ``unread``, ``attachment``) and of the door
that tells an answer (``base.support.receive``)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy, gettext_noop, pgettext_lazy
from ninja import Schema
from pydantic import AwareDatetime, Field
from pydantic.json_schema import SkipJsonSchema
from base.who_acted import PersonName

MAX_TEXT = 10_000
MAX_FILES = 5
#: Who wrote a message, as the conversation says it.
AUTHORS = (("customer", pgettext_lazy("support chat", "You")), ("agent", gettext_lazy("ERPlora support")))


class SupportFileIn(Schema):
    name: str = Field(min_length=1, max_length=255, title=gettext_noop("File name"))
    content_type: str = Field("application/octet-stream", max_length=255, title=gettext_noop("File type"))
    data: str = Field(min_length=1, title=gettext_noop("File"), description="The file, in base64.")


class SupportSendIn(Schema):
    """A message to ERPlora's support: words, files or both. The account, the business and the browser go with it."""

    text: str = Field("", max_length=MAX_TEXT, title=gettext_noop("Message"))
    #: Up to five files of any type, 20 MB in all. Out of the schema, so out of the assistant's tool: they are attached on
    #: the Support screen, and a model would make up their base64.
    attachments: SkipJsonSchema[list[SupportFileIn]] = Field(
        default_factory=list, max_length=MAX_FILES, title=gettext_noop("Attached files")
    )
    #: The hub's screen the person was on, as the SPA's router knew it.
    page: str | None = Field(None, max_length=500, title=gettext_noop("Screen"))


class SupportAttachmentOut(Schema):
    id: UUID
    name: str
    content_type: str
    size: int = Field(description="Its bytes.")


class SupportMessageOut(Schema):
    id: UUID
    author: Literal["customer", "agent"] = Field(
        description="«agent» is ERPlora's support.", json_schema_extra={"choices_of": "support_author"}
    )
    author_name: PersonName
    text: str
    created_at: dt.datetime
    attachments: list[SupportAttachmentOut]


class SupportMessagesIn(Schema):
    before: UUID | None = Field(None, description="The messages before this one, to read further back.")


class SupportMessagesOut(Schema):
    messages: list[SupportMessageOut] = Field(description="The latest, from the oldest to the newest.")
    has_more: bool = Field(description="Whether there are older ones.")


class SupportReadIn(Schema):
    """No input: the person's whole conversation."""


class SupportUnreadIn(Schema):
    """No input: what support answered this person and they have not read."""


class SupportUnreadOut(Schema):
    count: int
    last_message_id: UUID | None = Field(description="The last answer told, read or not: another one, another id.")
    last_message_at: dt.datetime | None


class SupportAttachmentIn(Schema):
    id: UUID


class SupportAttachmentFileOut(Schema):
    name: str
    content_type: str
    content_base64: str


class SupportReceiveIn(Schema):
    """An answer of support, as erplora.com tells it: never the whole text nor its files."""

    account: str = Field(min_length=1, max_length=64)
    message_id: UUID
    author_name: str = ""
    preview: str = ""
    created_at: AwareDatetime


class SupportReceiveOut(Schema):
    created: bool = Field(description="False: this answer had been told before.")
