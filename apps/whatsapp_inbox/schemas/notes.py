"""Schemas of the internal notes of a conversation."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

from apps.whatsapp_inbox.schemas.fields import A_NOTE, NOTE, ConversationPageIn, ConversationRefIn, Page, _text
from base.attempt_key import AttemptIn


class NoteListIn(ConversationPageIn):
    model_config = ConfigDict(json_schema_extra={"examples": [{"conversation": "Ana Ruiz"}]})


class NoteAddIn(AttemptIn, ConversationRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"conversation": "Ana Ruiz", "text": "She prefers the terrace"}]}
    )

    text: _text(5000, 1) = Field(description="The note; the customer never sees it.")


class NoteRefIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]})

    id: UUID = Field(title=NOTE, description="The note's id.", json_schema_extra=A_NOTE)


class NoteOut(Schema):
    id: UUID = Field(description="The note's id.")
    conversation_id: UUID = Field(description="Its conversation.")
    text: str = Field(description="The note.")
    author_id: UUID | None = Field(description="The id of the person who wrote it; empty when no person did.")
    author_name: str = Field(description="Their name when they wrote it.")
    created_at: datetime = Field(description="The instant (with its UTC offset) it was written.")
    can_delete: bool = Field(description="Whether the caller may delete it.")


class NotePage(Page[NoteOut]):
    pass


class NoteDeletedOut(Schema):
    id: UUID = Field(description="The deleted note.")
