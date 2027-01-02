"""Schemas of sending an email from an account: a reply in a conversation (EMAIL_INBOX-F12), a new email (F13), sending
again one that did not leave, and the files an email carries."""

from typing import Annotated, Literal
from uuid import UUID

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints, model_validator
from pydantic_core import InitErrorDetails, PydanticCustomError, ValidationError

from apps.email_inbox.models import Message
from apps.email_inbox.schemas.conversations import CONVERSATION
from base.schemas.base64_files import Base64Data, size_of

#: The most the files of one email may weigh together: what the large mail services take (Gmail, Outlook and Yahoo,
#: 25 MB). An account's server that takes less says so when it refuses the email.
MAX_ATTACHMENTS = 25 * 1024 * 1024
#: The body of a send: its files in base64, and the rest of it.
MAX_SEND_BODY = (MAX_ATTACHMENTS + 2) // 3 * 4 + 1024 * 1024

TOO_HEAVY = _("The attachments may weigh %(mb)s MB at most.")
TO_MISSING = _("Enter who it goes to.")
SUBJECT_MISSING = _("Write the subject.")
REPLY_OR_NEW = _("Give the conversation to reply in, or the account to write a new email from.")
NOT_AN_ADDRESS = _('"%(address)s" is not a valid email address.')
#: The type of the refusal of an address that is not one: it carries the address, to be named masked to whoever does
#: not see the customers' contact details.
NOT_AN_ADDRESS_ERROR = "email_inbox.not_an_address"


def _address(value: str) -> str:
    """With several addresses in To, Cc and Bcc, the refusal names the one that is wrong, as mail programs do."""
    if value:
        try:
            validate_email(value)
        except DjangoValidationError:
            message = str(NOT_AN_ADDRESS % {"address": value})
            raise PydanticCustomError(NOT_AN_ADDRESS_ERROR, message, {"address": value}) from None
    return value


Address = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_address)]


def weighing_at_most(limit: int) -> AfterValidator:
    """A list of files that weighs ``limit`` bytes at most, all of them together."""

    def check(files: list) -> list:
        if sum(size_of(file.data) for file in files) > limit:
            raise ValueError(str(TOO_HEAVY % {"mb": limit // (1024 * 1024)}))
        return files

    return AfterValidator(check)


class AttachmentIn(Schema):
    name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=255)] = Field(
        description="The file's name, as the other side sees it (presupuesto.pdf).", examples=["christmas-menu.pdf"]
    )
    content_type: str = Field(
        "application/octet-stream",
        max_length=255,
        description="Its type (application/pdf).",
        examples=["application/pdf"],
    )
    data: Base64Data = Field(title=gettext_noop("File"), description="The file, in base64.", examples=["JVBERi0xLjcK"])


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
        examples=["01a2cf4a-3acd-742a-bf1a-bc0d7c361c63"],
    )
    account_id: UUID | None = Field(
        None,
        title=gettext_noop("Send from"),
        description="The account to write a new email from, which starts a conversation of its own.",
        examples=["01a2cf4a-3acc-746e-a3ea-4f49a79af87d"],
    )
    to: list[Address] = Field(
        default_factory=list,
        title=gettext_noop("Send to"),
        description="Who it goes to. A reply without it goes to the address the email it answers asks for (its "
        "Reply-To, else whoever sent it).",
        examples=[["ana.garcia@gmail.com"]],
    )
    cc: list[Address] = Field(
        default_factory=list,
        title=gettext_noop("Cc"),
        description="Copied, if anyone.",
        examples=[["eventos@labrasa.es"]],
    )
    subject: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = Field(
        "",
        title=gettext_noop("Email subject"),
        description="The subject of a new email. A reply keeps the subject of the email it answers, with one «Re:».",
        examples=["Christmas dinner for 12"],
    )
    text: str = Field(
        "",
        max_length=100_000,
        title=gettext_noop("Text"),
        description="What it says. In a reply, the email it answers goes quoted below, as a mail program leaves it.",
        examples=["Hello Ana, we have kept a table for 12 on 20 December at 21:00. The Christmas menu is attached."],
    )
    attachments: Annotated[list[AttachmentIn], weighing_at_most(MAX_ATTACHMENTS)] = Field(
        default_factory=list,
        title=gettext_noop("Attachments"),
        description="The files it carries, 25 MB at most.",
        examples=[[{"name": "christmas-menu.pdf", "content_type": "application/pdf", "data": "JVBERi0xLjcK"}]],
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
        examples=["01a2cf4a-3acd-742a-bf1a-bc0faaf7ca6e"],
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
