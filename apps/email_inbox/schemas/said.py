"""Schemas of the reads that find what a write of the email inbox takes by the words a person said, each with the names
that write gives its data: the assistant's card reads them by those names, and the write checks them before its
card."""

from uuid import UUID

from ninja import Field, Schema

from apps.email_inbox.schemas.conversations import ASSIGNEE_REFERENCE, CARD_REFERENCE, CONVERSATION_REFERENCE, Reference


class ConversationSaidIn(Schema):
    id: UUID | None = Field(None, description="The conversation's id.")
    conversation: Reference | None = Field(None, description=CONVERSATION_REFERENCE)


class AssigneeSaidIn(Schema):
    id: UUID | None = Field(None, description="The id of the conversation that goes to them.")
    conversation: Reference | None = Field(None, description=CONVERSATION_REFERENCE)
    assignee_id: UUID | None = Field(None, description="The id of the person it goes to.")
    assignee: Reference | None = Field(None, description=ASSIGNEE_REFERENCE)


class CustomerSaidIn(Schema):
    customer_id: UUID | None = Field(None, description="The customer card's id.")
    customer: Reference | None = Field(None, description=CARD_REFERENCE)


class EmailSaidIn(Schema):
    id: UUID = Field(description="The email's id.")
    conversation_id: UUID | None = Field(None, description="The conversation it would go back to, of its account.")


class EmailFoundOut(Schema):
    id: UUID = Field(description="Its id.")
    name: str = Field(description="What tells it apart in its conversation: who sent it, when and its subject.")


class ConversationFoundOut(Schema):
    id: UUID = Field(description="Its id.")
    display_name: str = Field(description="What the inbox calls it.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")
