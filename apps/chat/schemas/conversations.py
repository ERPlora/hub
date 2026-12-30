"""Schemas of the team's side of the chat: the list of the conversations and one of them, what the bell and the device's
notices read, an answer, reading a conversation and its status."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.chat.schemas import CONVERSATION_ID, ConversationRefIn
from apps.chat.schemas.messages import Files, refuse_empty
from base.sensitive import CUSTOMER_CONTACT

ConversationStatus = Literal["open", "closed"]


class ConversationListIn(Schema):
    search: str | None = Field(
        None,
        max_length=200,
        description="Part of the customer's card's name, or of their email for whoever sees the customers' contact "
        "details.",
    )
    status: ConversationStatus | None = Field(None, description="Only the open ones, or only the closed ones.")
    unread: bool | None = Field(None, description="True: only those with something unread; false: the others.")
    limit: int = Field(50, ge=1, le=100, description="How many rows to return, at most 100.")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class ConversationOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    email: str | None = Field(description="The email the customer gave.", json_schema_extra=CUSTOMER_CONTACT)
    display_name: str = Field(
        description="Who it is with: their customer card's name, else their email (to whoever does not see the "
        "customers' contact details, masked: its first letter and its domain)."
    )
    customer_id: UUID | None = Field(description="The customer card it is joined to.")
    customer_name: str = Field(description="That card's name.")
    status: ConversationStatus = Field(description="open or closed.")
    unread: bool = Field(description="Whether a message of the customer is still unread by the team.")
    replies_left: int = Field(description="How many answers the team may still send until the customer writes again.")
    emails: bool = Field(description="Whether the customer gets each answer by email; no once they stopped them.")
    blocked: bool = Field(description="Whether the team blocked the customer's email: they can no longer write.")
    started_at: dt.datetime = Field(description="When it started.")
    last_message_at: dt.datetime = Field(description="When its last message was written.")
    last_message_preview: str = Field(description="The start of its last message.")


class ConversationPage(Schema):
    rows: list[ConversationOut] = Field(description="The conversations of this page, the newest message first.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped.")


class UnreadCountOut(Schema):
    count: int = Field(description="The conversations with a message of the customer nobody of the team has read.")


class NoticesIn(Schema):
    since: dt.datetime | None = Field(
        None, description="Only the customers who wrote from this instant on; empty = the last 24 hours."
    )
    limit: int = Field(20, ge=1, le=100, description="How many, the newest first (1 to 100).")


class NoticeOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    at: dt.datetime = Field(description="When the customer wrote their last message, still unread.")
    display_name: str = Field(description="Who: their customer card's name, else their email (masked as in the list).")
    last_message_preview: str = Field(description="The start of what they wrote last.")


class NoticesOut(Schema):
    rows: list[NoticeOut] = Field(description="The conversations with something unread, the newest message first.")


class SetStatusIn(ConversationRefIn):
    status: ConversationStatus = Field(description="open, or closed when it is done.")


class SendIn(ConversationRefIn):
    text: str = Field("", max_length=100_000, description="What the business answers.")
    attachments: Files = Field(default_factory=list, description="Photos or files: 5 at most, 20 MB in all.")
    client_key: UUID = Field(
        description="The caller's own key of this answer, a new UUID for each one and the same on a retry: it is kept "
        "once.",
        json_schema_extra={"attempt_key": True},
    )

    @model_validator(mode="after")
    def _a_message(self):
        refuse_empty(self.text, self.attachments)
        return self


class ReplyCheckIn(ConversationRefIn):
    client_key: UUID | None = Field(None, description="The key of the answer: one already kept is not refused.")


class ReactionOut(Schema):
    count: int = Field(description="How many conversations changed.")


class ExpireOut(Schema):
    count: int = Field(description="How many conversations this run erased.")
