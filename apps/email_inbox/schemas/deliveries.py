"""Schemas of handing an email to its account's servers after the COMMIT, and of resuming what was left half-way."""

from typing import Literal
from uuid import UUID

from ninja import Field, Schema

#: What is handed over: an email to send, the copy of one sent to keep in the sent folder, a chat's message to keep
#: in the inbox.
Step = Literal["send", "copy", "inbox"]


class DeliveryRefIn(Schema):
    id: UUID = Field(description="The email.")


class ClaimOut(Schema):
    claimed: bool = Field(description="Whether it is to be handed over now (due, nobody else on it).")
    step: Step | None = Field(None, description="What is handed over.")


class RecordIn(Schema):
    id: UUID = Field(description="The email handed over.")
    step: Step = Field(description="What was handed over.")
    kind: Literal["done", "refused", "no_answer", "password_rejected", "nowhere"] = Field(
        description="How the server answered (apps.email_inbox.transmit)."
    )
    said: str = Field("", max_length=500, description="What the server said, or why it could not be reached.")
    retry: bool = Field(
        True, description="Whether a server that did not answer is tried again; if not, the email is not sent."
    )


class RecordOut(Schema):
    status: str | None = Field(description="The email's status now; none when it is gone.")
    copy_due: bool = Field(False, description="Whether its copy is to be kept in the sent folder now.")


class ResumeIn(Schema):
    """No input: what this business left half-way."""


class ResumeOut(Schema):
    emails: int = Field(description="Emails handed to their servers again.")
