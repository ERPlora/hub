"""What the system's operations of the email of each answer take and answer: the answer, the email a delivery takes and
how it ended."""

from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.chat.schemas import LetterOut


class MessageRef(Schema):
    message_id: UUID = Field(description="An answer of the team.")


class ReplyRunOut(Schema):
    queued: int = Field(description="How many answers this run handed over to be emailed.")


class ReplyClaimOut(Schema):
    claimed: bool = Field(description="Whether this delivery took the answer's email; no when nothing is due.")
    letter: LetterOut | None = Field(None, description="The email to the customer.")


class ReplyRecordIn(MessageRef):
    failure: str = Field("", description="Why it did not leave (refused or unavailable); empty when it left.")


class ReplyRecordOut(Schema):
    status: Literal["queued", "sent", "failed"] | None = Field(
        description="Where its email is now: waiting for its next try, sent or not sent; none when nobody held it."
    )
