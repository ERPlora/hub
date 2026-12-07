"""Schemas of sending an email from an account: a reply in a conversation (EMAIL_INBOX-F12), a new email (F13), sending
again one that did not leave, and the files an email carries."""

import base64
import binascii
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints, model_validator
from pydantic_core import InitErrorDetails, PydanticCustomError, ValidationError

from apps.customer.schemas.fields import Email
from apps.email_inbox.models import Message
from apps.email_inbox.schemas.accounts import AN_ACCOUNT
from apps.email_inbox.schemas.conversations import A_CONVERSATION, CONVERSATION
from base.schemas.assistant import AN_ATTACHED_FILE, IN_OWN_WORDS, names

#: The most the files of one email may weigh together: what the large mail services take (Gmail, Outlook and Yahoo,
#: 25 MB). An account's server that takes less says so when it refuses the email.
MAX_ATTACHMENTS = 25 * 1024 * 1024
#: The body of a send: its files in base64, and the rest of it.
MAX_SEND_BODY = (MAX_ATTACHMENTS + 2) // 3 * 4 + 1024 * 1024

FILE_UNREADABLE = _("This file could not be read.")
TOO_HEAVY = _("The attachments may weigh %(mb)s MB at most.")
TO_MISSING = _("Enter who it goes to.")
SUBJECT_MISSING = _("Write the subject.")
REPLY_OR_NEW = _("Give the conversation to reply in, or the account to write a new email from.")
# The assistant's card names an email sent from the Hub by its subject, as its thread shows it.
AN_EMAIL = names("email_inbox.message.get", name=("subject",))


def _decodable(value: str) -> str:
    try:
        base64.b64decode(value, validate=True)
    except (binascii.Error, ValueError):
        raise ValueError(str(FILE_UNREADABLE)) from None
    return value


def size_of(data: str) -> int:
    """The bytes the base64 ``data`` holds, without decoding it."""
    return len(data) * 3 // 4 - data[-2:].count("=")


def weighing_at_most(limit: int) -> AfterValidator:
    """A list of files that weighs ``limit`` bytes at most, all of them together."""

    def check(files: list) -> list:
        if sum(size_of(file.data) for file in files) > limit:
            raise ValueError(str(TOO_HEAVY % {"mb": limit // (1024 * 1024)}))
        return files

    return AfterValidator(check)


class AttachmentIn(Schema):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)] = Field(
        description="The file's name, as the other side sees it (presupuesto.pdf)."
    )
    content_type: str = Field("application/octet-stream", max_length=255, description="Its type (application/pdf).")
    data: Annotated[str, AfterValidator(_decodable)] = Field(
        description="The file, in base64; from the chat, the name of the one the person attached.",
        json_schema_extra=AN_ATTACHED_FILE,
    )


def refused(model: str, field: str, message: str, value: object) -> ValidationError:
    """A 422 of one field raised from a model validator: under the field it belongs to, not the whole input."""
    return ValidationError.from_exception_data(
        model, [InitErrorDetails(type=PydanticCustomError("value_error", message), loc=(field,), input=value)]
    )


class SendIn(Schema):
    conversation_id: UUID | None = Field(
        None,
        title=CONVERSATION,
        description="The conversation to reply in. Leave it out to write a new email from account_id.",
        json_schema_extra=A_CONVERSATION,
    )
    account_id: UUID | None = Field(
        None,
        title=gettext_noop("Send from"),
        description="The account to write a new email from, which starts a conversation of its own.",
        json_schema_extra=AN_ACCOUNT,
    )
    to: list[Email] = Field(
        default_factory=list,
        title=gettext_noop("Send to"),
        description="Who it goes to. A reply without it goes to the address the email it answers asks for (its "
        "Reply-To, else whoever sent it).",
        json_schema_extra=IN_OWN_WORDS,
    )
    cc: list[Email] = Field(
        default_factory=list, title=gettext_noop("Cc"), description="Copied, if anyone.", json_schema_extra=IN_OWN_WORDS
    )
    subject: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = Field(
        "",
        title=gettext_noop("Email subject"),
        description="The subject of a new email. A reply keeps the subject of the email it answers, with one «Re:».",
    )
    text: str = Field(
        "",
        max_length=100_000,
        title=gettext_noop("Text"),
        description="What it says. In a reply, the email it answers goes quoted below, as a mail program leaves it.",
    )
    attachments: Annotated[list[AttachmentIn], weighing_at_most(MAX_ATTACHMENTS)] = Field(
        default_factory=list, title=gettext_noop("Attachments"), description="The files it carries, 25 MB at most."
    )
    send_key: UUID = Field(
        description="A key of the caller's own for THIS email (a new UUID per email, the same on a retry): sending "
        "again with it never sends twice.",
        json_schema_extra={"attempt_key": True},
    )

    @model_validator(mode="after")
    def _reply_or_new(self) -> "SendIn":
        if (self.conversation_id is None) == (self.account_id is None):
            raise ValueError(str(REPLY_OR_NEW))
        if self.account_id is not None and not self.to:
            raise refused("SendIn", "to", str(TO_MISSING), self.to)
        if self.account_id is not None and not self.subject:
            raise refused("SendIn", "subject", str(SUBJECT_MISSING), self.subject)
        return self


class RetryIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Email"),
        description="The email that did not leave, sent from the Hub.",
        json_schema_extra=AN_EMAIL,
    )


class SentOut(Schema):
    id: UUID = Field(description="The email.")
    conversation_id: UUID = Field(description="Its conversation.")
    account_id: UUID = Field(description="The account it leaves from.")
    status: Literal[*Message.Status.values] = Field(
        description="queued and sending: on its way; sent: its server took it; failed: it refused it."
    )
    error_code: str = Field("", description="Why it did not leave, when it failed.")
    error_message: str = Field("", description="What the server said, when it refused it.")
