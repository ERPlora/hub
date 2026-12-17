"""Schemas of what the inbox tells a person: the customer emails waiting for an answer, what somebody else assigned
to them and their scheduled emails that were not sent, for the bell's counts and the device's notices."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema


class NoticeCountIn(Schema):
    pass


class AwaitingCountOut(Schema):
    count: int = Field(
        description="Open conversations in «Important» of the accounts the caller sees whose last email is the other "
        "side's: customers waiting for an answer."
    )


class AssignedCountOut(Schema):
    count: int = Field(
        description="Conversations in «Important» somebody else assigned to the caller that are waiting for an answer."
    )


class NoticesIn(Schema):
    since: datetime | None = Field(
        None, description="Only from this instant on (the customer's email, or the assignment); empty = the last 24 hours."
    )
    limit: int = Field(20, ge=1, le=100, description="How many, the newest first (1 to 100).")


class NoticeOut(Schema):
    id: UUID = Field(description="The conversation's id.")
    at: datetime = Field(description="When it happened: the customer's email still unanswered, or the assignment.")
    display_name: str = Field(
        description="Who wrote: the customer card's name, else their name, else their address (masked to whoever does "
        "not see the customers' contact details)."
    )
    subject: str = Field(description="The subject of the conversation's last email.")


class NoticesOut(Schema):
    rows: list[NoticeOut] = Field(description="What the device tells, the newest first.")


class FailedCountOut(Schema):
    count: int = Field(description="The caller's own scheduled emails that could not leave at their time.")


class FailedNoticeOut(Schema):
    id: UUID = Field(description="The scheduled email's id.")
    at: datetime = Field(description="When it was to leave.")
    display_name: str = Field(
        description="Whom it was for: the conversation's contact, or a new email's first recipient, masked to whoever "
        "does not see the customers' contact details."
    )
    reason: str = Field(description="Why it was not sent, in the language it was scheduled in.")
    opens: str = Field(
        description="What a tap opens in the inbox: its conversation (conversation=<id>), or a new email's page "
        "(compose=<id>)."
    )


class FailedNoticesOut(Schema):
    rows: list[FailedNoticeOut] = Field(description="What the device tells, the newest first.")
