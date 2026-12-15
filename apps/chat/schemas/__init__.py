"""Chat's schemas: its settings, and an email it sends. What its public page sends and reads through the Hub's public door is
in ``public``."""

from uuid import UUID

from ninja import Field, Schema

#: A conversation, as the page names it.
CONVERSATION_ID = "The conversation."


class NoIn(Schema):
    """Nothing to send."""


class SettingsOut(Schema):
    open: bool = Field(description="Whether customers can write on the chat page.")
    page_url: str = Field(description="The chat page's address, for its link and its QR code.")
    website_button: bool = Field(description="Whether the published website shows the chat's button.")


class SettingsIn(Schema):
    open: bool | None = Field(None, description="Open the chat page to customers or close it; none keeps it.")
    website_button: bool | None = Field(None, description="Show the chat's button on the website; none keeps it.")


class ConversationRef(Schema):
    conversation_id: UUID = Field(description=CONVERSATION_ID)


class LetterOut(Schema):
    to: str = Field(description="Who the email goes to.")
    subject: str = Field(description="The email's subject.")
    body: str = Field(description="The email's text.")
    key: UUID = Field(description="Names the email: sent again, it is the same email.")
