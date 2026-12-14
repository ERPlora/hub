"""Schemas of the chat page: what it sends and reads through the Hub's public door, as nobody signed in. Its device's
cookie goes with every call; a conversation is named by its id, and only the device that holds it gets it."""

import datetime as dt
from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from ninja import Field, Schema
from pydantic import AwareDatetime, StringConstraints, model_validator
from pydantic.json_schema import SkipJsonSchema

from apps.chat.schemas import CONVERSATION_ID, ConversationRef
from apps.chat.schemas.messages import Files, MessageOut, refuse_empty
from apps.customer.schemas.fields import Email
from base.public_recaptcha import RecaptchaIn

#: A link's key, as ``keys.key_for`` writes it, with room to spare.
KEY_LENGTH = 64

# Says nothing of why: a robot learns nothing, and a person still has a way to write.
NOT_TAKEN = _("We could not take this message. Try again in a few minutes.")


class PublicPageOut(Schema):
    business_name: str = Field(description="The business's name, as erplora.com registered it; empty in a demo.")
    logo_url: str = Field(description="Where the business's own address serves its logo; empty = none.")
    privacy_policy_url: str = Field(description="The privacy policy the first message links to.")
    open: bool = Field(description="Whether customers can write.")
    website_button: bool = Field(description="Whether the website shows the chat's button: open and switched on.")
    website_url: str = Field(description="The business's published website; empty without one.")


class PublicConversationOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    started_at: dt.datetime = Field(description="When it started.")
    last_message_at: dt.datetime = Field(description="When its last message was written.")
    last_message_preview: str = Field(description="The start of its last message.")


class PublicConversationsOut(Schema):
    conversations: list[PublicConversationOut] = Field(description="This device's, the newest message first.")


class PublicSendIn(RecaptchaIn):
    conversation_id: UUID | None = Field(None, description="The conversation; none for the first message of a new one.")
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
    conversation_id: UUID = Field(description="The conversation, for the next messages.")
    message: MessageOut = Field(description="The message as the chat shows it.")


class PublicOpenIn(Schema):
    key: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=KEY_LENGTH)] = Field(
        description="The key an email's link carries."
    )


class PublicOpenOut(Schema):
    conversation_id: UUID = Field(description="The conversation the link opens, now held by this device.")


class PublicReadIn(ConversationRef):
    until: AwareDatetime = Field(description="When the newest answer of the business the page showed was written.")


class PublicReadOut(Schema):
    seen_until: dt.datetime | None = Field(description="Up to when the customer has seen the business's answers.")
