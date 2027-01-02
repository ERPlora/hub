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
        examples=["Noelia"],
    )
    status: ConversationStatus | None = Field(
        None, description="Only the open ones, or only the closed ones; empty: both.", examples=["open"]
    )
    unread: bool | None = Field(
        None, description="True: only those with something unread; false: the others; empty: both.", examples=[True]
    )
    limit: int = Field(50, ge=1, le=100, description="How many rows to return, at most 100.", examples=[20])
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.", examples=[0])


class ConversationOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    email: str | None = Field(description="The email the customer gave.", json_schema_extra=CUSTOMER_CONTACT)
    display_name: str = Field(
        description="Who it is with: their customer card's name, else their email (to whoever does not see the "
        "customers' contact details, masked: its first letter and its domain)."
    )
    customer_id: UUID | None = Field(
        description="The id of the customer card (Customers) it is joined to; none without one."
    )
    customer_name: str = Field(description="That card's name.")
    status: ConversationStatus = Field(
        description="open: it goes on; closed: the team marked it done, and the customer writing again opens it."
    )
    unread: bool = Field(description="Whether a message of the customer is still unread by the team.")
    replies_left: int = Field(description="How many answers the team may still send until the customer writes again.")
    emails: bool = Field(description="Whether the customer gets each answer by email; no once they stopped them.")
    blocked: bool = Field(description="Whether the team blocked the customer's email: they can no longer write.")
    started_at: dt.datetime = Field(description="When it started, an ISO 8601 date and time with its offset.")
    last_message_at: dt.datetime = Field(
        description="When its last message was written, an ISO 8601 date and time with its offset."
    )
    last_message_preview: str = Field(description="The start of its last message.")


class ConversationPage(Schema):
    rows: list[ConversationOut] = Field(description="The conversations of this page, the newest message first.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped.")


class UnreadCountOut(Schema):
    count: int = Field(
        description="The conversations with a message of the customer nobody of the team has read.", examples=[3]
    )


class NoticesIn(Schema):
    since: dt.datetime | None = Field(
        None,
        description="Only the customers who wrote from this instant on, an ISO 8601 date and time with its offset; "
        "empty = the last 24 hours.",
        examples=["2027-01-15T09:00:00+01:00"],
    )
    limit: int = Field(20, ge=1, le=100, description="How many, the newest first (1 to 100).", examples=[20])


class NoticeOut(Schema):
    id: UUID = Field(description=CONVERSATION_ID)
    at: dt.datetime = Field(
        description="When the customer wrote their last message, still unread: an ISO 8601 date and time with its "
        "offset."
    )
    display_name: str = Field(description="Who: their customer card's name, else their email (masked as in the list).")
    last_message_preview: str = Field(description="The start of what they wrote last.")


class NoticesOut(Schema):
    rows: list[NoticeOut] = Field(description="The conversations with something unread, the newest message first.")


class SetStatusIn(ConversationRefIn):
    status: ConversationStatus = Field(
        description="open to open it again, or closed when it is done.", examples=["closed"]
    )


class SendIn(ConversationRefIn):
    text: str = Field(
        "",
        max_length=100_000,
        description="What the business answers; it may be empty when files go.",
        examples=["Hi Noelia, yes: we have a table for four on the terrace tomorrow at 9 pm."],
    )
    attachments: Files = Field(default_factory=list, description="Photos or files: 5 at most, 20 MB in all.")
    client_key: UUID = Field(
        description="The caller's own key of this answer, a new UUID for each one and the same on a retry: it is kept "
        "once.",
        examples=["0194f3b0-4a9d-7e24-b063-8b4c5d6e7f80"],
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
