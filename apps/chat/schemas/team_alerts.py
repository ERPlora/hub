"""What the system's operations of the email to the team take and answer: the emails a delivery takes, one per person,
and whether they left."""

import datetime as dt
from uuid import UUID

from ninja import Field, Schema

from apps.chat.schemas import CONVERSATION_ID, LetterOut


class RunOut(Schema):
    queued: int = Field(description="How many conversations this run handed over to be emailed.")


class AlertClaimOut(Schema):
    claimed: bool = Field(description="Whether this delivery took the conversation's alert; no when nothing is due.")
    letters: list[LetterOut] = Field(default_factory=list, description="One email per person to tell.")
    unread_since: dt.datetime | None = Field(None, description="The first unread message the emails tell of.")


class AlertRecordIn(Schema):
    conversation_id: UUID = Field(description=CONVERSATION_ID)
    unread_since: dt.datetime | None = Field(None, description="The first unread message the emails told of.")
    done: list[UUID] = Field(
        default_factory=list, description="The emails that left, or whose address takes no mail: not sent again."
    )
    told: bool = Field(False, description="Whether every email of the delivery is done: the team was told.")


class AlertRecordOut(Schema):
    alerted_at: dt.datetime | None = Field(description="When the team was told; none while it was not.")
