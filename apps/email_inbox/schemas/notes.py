"""Schemas of the team's internal notes on a conversation."""

from datetime import datetime
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.email_inbox.schemas.conversations import ConversationPageIn, ConversationRefIn, Page, bounded
from base.attempt_key import AttemptIn
from base.schemas.assistant import names

NOTE = gettext_noop("Note")
# The assistant's card names a note by its text, as the thread shows it.
A_NOTE = names("email_inbox.note.get", name=("text",))


class NoteListIn(ConversationPageIn):
    pass


class NoteAddIn(AttemptIn, ConversationRefIn):
    text: bounded(5000, 1) = Field(
        description="The note; the other side never sees it.",
        examples=["Call her after five to confirm the deposit for the table of 12."],
    )


class NoteRefIn(Schema):
    id: UUID = Field(
        title=NOTE,
        description="The note's id.",
        json_schema_extra=A_NOTE,
        examples=["01a2cf4a-3acd-742a-bf1a-bc10eaf89af6"],
    )


class NoteOut(Schema):
    id: UUID = Field(description="The note's id.")
    conversation_id: UUID = Field(description="Its conversation.")
    text: str = Field(description="The note.")
    author_id: UUID | None = Field(description="Who wrote it.")
    author_name: str = Field(description="Their name when they wrote it.")
    created_at: datetime = Field(description="When.")
    can_delete: bool = Field(description="Whether the caller may delete it.")


class NotePage(Page[NoteOut]):
    pass


class NoteDeletedOut(Schema):
    id: UUID = Field(description="The deleted note.")
