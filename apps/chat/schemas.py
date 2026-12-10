"""Chat's schemas: the settings, and what its public page sends and reads through the Hub's public door."""

import datetime as dt
from typing import Annotated, Literal, get_type_hints
from uuid import UUID

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import AfterValidator, StringConstraints, model_validator
from pydantic.json_schema import SkipJsonSchema

from apps.email_inbox.schemas.chat_messages import ReceiveIn
from base.public_recaptcha import RecaptchaIn

INVALID_EMAIL = _("That email is not a valid address.")
EMPTY_MESSAGE = _("Write a message or attach a file.")
# Says nothing of why: a robot learns nothing, and a person still has a way to write.
NOT_TAKEN = _("We could not take this message. Try again in a few minutes.")
#: The inbox's own limits for a chat message: 5 files and 20 MB in all.
ChatFiles = get_type_hints(ReceiveIn, include_extras=True)["attachments"]
#: A conversation's key, as ``secrets.token_urlsafe`` writes it.
KEY_LENGTH = 64


def _email(value: str) -> str:
    if value:
        try:
            validate_email(value)
        except ValidationError:
            raise ValueError(str(INVALID_EMAIL)) from None
    return value


Key = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=KEY_LENGTH)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=254), AfterValidator(_email)]


class NoIn(Schema):
    """Nothing to send."""


class SettingsOut(Schema):
    account_id: UUID | None = Field(description="The Email inbox account the chat uses; none: the chat is closed.")
    account_address: str = Field(description="That account's address; empty without one.")
    open: bool = Field(description="Whether customers can write on the chat page.")
    page_url: str = Field(description="The chat page's address, for its link and its QR code.")
    website_button: bool = Field(description="Whether the published website shows the chat's button.")


class SettingsIn(Schema):
    account: Email | None = Field(None, description="The address of the connected inbox account the chat uses; none keeps it.")
    website_button: bool | None = Field(None, description="Show the chat's button on the website; none keeps it.")


class ClosedCountOut(Schema):
    count: int = Field(description="1 while the chat is on without an account, closed to customers; else 0.")


class PublicPageOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    logo_url: str = Field(description="Where the business's own address serves its logo; empty = none.")
    privacy_policy_url: str = Field(description="The privacy policy the first step links to.")
    open: bool = Field(description="Whether customers can write.")
    website_button: bool = Field(description="Whether the website shows the chat's button: open and switched on.")
    website_url: str = Field(description="The business's published website; empty without one.")


class PublicFileOut(Schema):
    id: str = Field(description="The file's id in its conversation.")
    name: str = Field(description="Its name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size in bytes.")


class PublicMessageOut(Schema):
    id: UUID = Field(description="The message.")
    author: Literal["customer", "agent"] = Field(description="Who wrote it: the customer or the business.")
    author_name: str = Field(description="The name of whoever wrote it.")
    text: str = Field(description="What they wrote, without quoted text.")
    created_at: dt.datetime = Field(description="When.")
    attachments: list[PublicFileOut] = Field(description="Its files.")


class PublicMessagesIn(Schema):
    key: Key = Field(description="The conversation's key.")
    before: UUID | None = Field(None, description="The oldest message already shown, for the earlier ones.")
    limit: int = Field(50, ge=1, le=100, description="How many messages, at most 100.")


class PublicMessagesOut(Schema):
    messages: list[PublicMessageOut] = Field(description="Oldest first.")
    has_more: bool = Field(description="Whether there are earlier messages.")


class PublicSendIn(RecaptchaIn):
    key: str = Field("", max_length=KEY_LENGTH, description="The conversation's key; empty for the first message.")
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = Field(
        "", description="The customer's name, with the first message."
    )
    email: Email = Field(
        "", description="The customer's email, with the first message."
    )
    text: str = Field("", max_length=100_000, description="What the customer writes.")
    attachments: ChatFiles = Field(default_factory=list, description="Photos or files: 5 at most, 20 MB in all.")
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
    key: str = Field(description="The conversation's key, for the next messages.")
    message: PublicMessageOut = Field(description="The message as the chat shows it.")


class PublicAttachmentIn(RecaptchaIn):
    key: Key = Field(description="The conversation's key.")
    attachment_id: str = Field(max_length=64, description="The file's id, as the messages list it.")


class PublicAttachmentOut(Schema):
    filename: str = Field(description="The file's name.")
    content_type: str = Field(description="Its type.")
    content_base64: str = Field(description="Its content, in base64.")
