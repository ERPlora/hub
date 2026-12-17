"""Schemas of the chat page: what it sends and reads through the Hub's public door, as nobody signed in. A conversation
is named by a key: the provisional key its email's first message gets, or the key its emails carry."""

from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import StringConstraints, model_validator
from pydantic.json_schema import SkipJsonSchema

from apps.chat.schemas.messages import Files, MessageOut, MessagesOut, refuse_empty
from apps.customer.schemas.fields import Email
from base.public_recaptcha import RecaptchaIn

#: A conversation's key, as ``keys.key_for`` writes it, with room to spare.
KEY_LENGTH = 64

Key = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=KEY_LENGTH)]
#: The description of a key the page sends.
KEY = "The conversation's key: the provisional key its first message gave, or its emails' key."

# Says nothing of why: a robot learns nothing, and a person still has a way to write.
NOT_TAKEN = _("We could not take this message. Try again in a few minutes.")


class PublicPageOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    logo_url: str = Field(description="Where the business's own address serves its logo; empty = none.")
    privacy_policy_url: str = Field(description="The privacy policy the first message links to.")
    open: bool = Field(description="Whether customers can write.")
    website_button: bool = Field(description="Whether the website shows the chat's button: open and switched on.")
    website_url: str = Field(description="The business's published website; empty without one.")


class PublicMessagesIn(Schema):
    key: Key = Field(description=KEY)
    before: UUID | None = Field(None, description="The oldest message already shown, for the earlier ones.")
    limit: int = Field(50, ge=1, le=100, description="How many messages, at most 100.")


class PublicMessagesOut(MessagesOut):
    emails: bool | None = Field(
        description="Whether the customer gets each answer of the team by email; none with a provisional key, which "
        "cannot change it."
    )
    blocked: bool = Field(description="Whether the business blocked this conversation: it can no longer write.")


class PublicConfirmIn(Schema):
    key: Key = Field(description="The key of the email's link the page was opened with.")


class PublicConfirmOut(Schema):
    """Nothing: the conversation opens as it did."""


class PublicEmailsIn(Schema):
    key: Key = Field(description=KEY)
    emails: bool = Field(description="True: send me each answer by email; false: stop these emails.")


class PublicEmailsOut(Schema):
    emails: bool = Field(description="Whether the customer gets each answer of the team by email now.")


class PublicAttachmentIn(Schema):
    key: Key = Field(description=KEY)
    attachment_id: UUID = Field(description="The file, as the messages list it.")


class PublicSendIn(RecaptchaIn):
    key: Annotated[str, StringConstraints(strip_whitespace=True, max_length=KEY_LENGTH)] = Field(
        "", description="The conversation's key; empty for the first message of a new one."
    )
    email: Email = Field("", description="The customer's email, with the first message of a conversation.")
    text: str = Field("", max_length=100_000, description="What the customer writes.")
    attachments: Files = Field(default_factory=list, description="Photos or files: 5 at most, 20 MB in all.")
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
        refuse_empty(self.text, self.attachments)
        return self


class PublicSentOut(Schema):
    key: str = Field(
        description="The key the page keeps for the next messages: the one it sent, or the provisional key of the "
        "conversation the message starts; empty when the email already had its conversation, whose link goes to that "
        "email."
    )
    message: MessageOut | None = Field(
        description="The message as the chat shows it; none when the email already had its conversation."
    )
