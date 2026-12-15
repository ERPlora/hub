"""What the system's operations of the email to the customer take and answer: a run of its task, the email it takes and
how far the email went."""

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


class ReplyClaimOut(Schema):
    claimed: bool = Field(description="Whether this delivery took the conversation's email; no when nothing is due.")
    letter: LetterOut | None = Field(None, description="The email to the customer, when taken.")
    until: dt.datetime | None = Field(None, description="When the newest answer the email carries was written.")


class ReplyRecordIn(Schema):
    conversation_id: UUID = Field(description=CONVERSATION_ID)
    until: dt.datetime | None = Field(
        None, description="When the newest answer the email carried was written; none when it did not leave."
    )


class ReplyRecordOut(Schema):
    emailed_until: dt.datetime | None = Field(description="Up to which answer the customer's emails have carried.")
