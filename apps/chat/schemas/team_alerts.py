"""What the system's operations of the email to the team take and answer: the emails a delivery takes, one per person,
and whether they left."""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema

from apps.chat.schemas import CONVERSATION_ID


class RunOut(Schema):
    queued: int = Field(description="How many conversations this run handed over to be emailed.")


class LetterOut(Schema):
    to: str = Field(description="Who the email goes to.")
    subject: str = Field(description="The email's subject.")
    body: str = Field(description="The email's text.")
    key: UUID = Field(description="Names the email: sent again, it is the same email.")


class AlertClaimOut(Schema):
    claimed: bool = Field(description="Whether this delivery took the conversation's alert; no when nothing is due.")
    letters: list[LetterOut] = Field(default_factory=list, description="One email per person to tell.")
    unread_since: dt.datetime | None = Field(None, description="The first unread message the emails tell of.")


class AlertRecordIn(Schema):
    conversation_id: UUID = Field(description=CONVERSATION_ID)
    unread_since: dt.datetime | None = Field(
        None, description="The first unread message the emails told of; none when they did not leave."
    )


class AlertRecordOut(Schema):
    alerted_at: dt.datetime | None = Field(description="When the team was told; none while it was not.")
