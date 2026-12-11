"""Schemas of the reads that find what a write of the WhatsApp inbox takes by the words a person said, each with the
names that write gives its data: the assistant's card reads them by those names, and the write checks them before its
card."""

from uuid import UUID

from ninja import Field, Schema

from apps.whatsapp_inbox.schemas.fields import CONVERSATION_REFERENCE, Reference


class ConversationSaidIn(Schema):
    id: UUID | None = Field(None, description="The conversation's id.")
    conversation: Reference | None = Field(None, description=CONVERSATION_REFERENCE)


class AssigneeSaidIn(Schema):
    assignee_id: UUID | None = Field(None, description="The id of the person it goes to.")
    unassign: bool = Field(False, description="True: it goes to nobody.")
    assignee: Reference | None = Field(
        None, description="The person's name, username or email, or «me» for the caller, when the id is not known."
    )


class CustomerSaidIn(Schema):
    customer_id: UUID | None = Field(None, description="The customer card's id.")
    customer: Reference | None = Field(
        None, description="The card's name (or a part of it), phone or email, when its id is not known."
    )


class ConversationFoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when no conversation was said.")
    display_name: str = Field(description="What the inbox calls it; empty when none was said.")


class FoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when nothing was said.")
    name: str = Field(description="Its name; empty when nothing was said.")
