"""Chat's schemas: its settings, how the team names a conversation, and an email it sends. What its public page sends and
reads through the Hub's public door is in ``public``."""

from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, ValidationInfo, field_validator

from base.schemas.assistant import names

#: A conversation, as the page names it.
CONVERSATION_ID = "The conversation's id."
WHICH_CONVERSATION = _("Say which conversation: the customer's name or their email.")
CONVERSATION = gettext_noop("Conversation")
OPEN_TO_CUSTOMERS = gettext_noop("Open to customers")
WEBSITE_BUTTON = gettext_noop("Chat button on the website")

# The assistant's card names a conversation as the list does, never by its id, and finds the words a person said of it as
# the operation will.
A_CONVERSATION = names("chat.conversation.get", by="conversation_id", name=("display_name",))
A_CONVERSATION_SAID = {
    "name_of": "conversation_id",
    **names(
        "chat.conversation.get", by="conversation", name=("display_name",), as_said=True, unless=("conversation_id",)
    ),
}


class NoIn(Schema):
    """Nothing to send."""


class SettingsOut(Schema):
    open: bool = Field(description="Whether customers can write on the chat page.", examples=[True])
    page_url: str = Field(
        description="The chat page's address, for its link and its QR code.",
        examples=["https://labrasa.erplora.com/chat"],
    )
    website_button: bool = Field(description="Whether the published website shows the chat's button.", examples=[True])


class SettingsIn(Schema):
    open: bool | None = Field(
        None,
        title=OPEN_TO_CUSTOMERS,
        description="Open the chat page to customers or close it; none keeps it.",
        examples=[False],
    )
    website_button: bool | None = Field(
        None, title=WEBSITE_BUTTON, description="Show the chat's button on the website; none keeps it.", examples=[True]
    )


class ConversationRef(Schema):
    conversation_id: UUID = Field(description=CONVERSATION_ID)


class ConversationRefIn(Schema):
    """A conversation as the team names it: by its id or, without it, by its customer (``conversation``)."""

    conversation_id: UUID | None = Field(
        None,
        title=CONVERSATION,
        description="The conversation's id, as the conversations list gives it.",
        examples=["0194f3a2-6c1e-7b8a-9d2f-3e4c5a6b7c8d"],
        json_schema_extra=A_CONVERSATION,
    )
    conversation: Annotated[str, StringConstraints(strip_whitespace=True, max_length=254)] | None = Field(
        None,
        validate_default=True,
        title=CONVERSATION,
        description="The customer's name, or a part of it, or their email, when the id is not known.",
        examples=["Noelia García"],
        json_schema_extra=A_CONVERSATION_SAID,
    )

    @field_validator("conversation")
    @classmethod
    def _said(cls, value: str | None, info: ValidationInfo) -> str | None:
        if not value and info.data.get("conversation_id") is None:
            raise ValueError(str(WHICH_CONVERSATION))
        return value


class LetterOut(Schema):
    to: str = Field(description="Who the email goes to.")
    subject: str = Field(description="The email's subject.")
    body: str = Field(description="The email's text.")
    key: UUID = Field(description="Names the email: sent again, it is the same email.")
