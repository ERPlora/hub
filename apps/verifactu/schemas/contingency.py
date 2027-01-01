"""The queue of records waiting for the AEAT, and what a pass that sends them gives back."""

import datetime as dt
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.verifactu.schemas.fields import (
    D_SEALED_AT,
    EXAMPLE_INVOICE_NUMBER,
    SEARCH,
    Direction,
    EnvironmentCode,
    OptionalText,
    PageIn,
    RecordRefIn,
    StatusCode,
    TypeCode,
)


class QueueRowOut(Schema):
    id: UUID = Field(description="Id of the record.")
    invoice_number: str = Field(description="Number of its invoice.")
    record_type: TypeCode = Field(description="alta or anulacion.")
    environment: EnvironmentCode = Field(description="testing or production.")
    attempts: int = Field(description="Failed sends so far.")
    status: StatusCode = Field(
        description="`pending`: waiting to go out; `sent`: sent, the AEAT's answer has not come."
    )
    next_attempt_at: dt.datetime | None = Field(
        description="Next attempt, ISO 8601 in UTC; none while a refusal of the gateway waits for a change."
    )
    last_error: str = Field(
        description="Why the last attempt did not go, in the reader's language."
    )
    created_at: dt.datetime = Field(description=D_SEALED_AT)


class TransmitOut(Schema):
    chains: int = Field(description="Chains that were sent.", examples=[1])
    sent: int = Field(description="Records sent.", examples=[3])
    accepted: int = Field(description="Records the AEAT accepted.", examples=[2])
    accepted_with_errors: int = Field(
        description="Records the AEAT accepted with errors.", examples=[1]
    )
    rejected: int = Field(description="Records the AEAT rejected.", examples=[0])
    waiting: int = Field(description="Records still waiting.", examples=[0])
    reason: str = Field(
        description="Why nothing could be sent, as a code (empty when it could).", examples=[""]
    )
    message: str = Field(description="That reason in the reader's language.")


class ContingencyListIn(PageIn):
    search: OptionalText(120) = Field(
        None, description=SEARCH + " Invoice number or the last error.", examples=[EXAMPLE_INVOICE_NUMBER]
    )
    environment: EnvironmentCode | None = Field(
        None, description="Only testing or only production.", examples=["production"]
    )
    sort: Literal["next_attempt_at", "invoice_number", "attempts", "status", "created_at"] | None = Field(
        None, description="Column to sort by (the order they go out by default).", examples=["attempts"]
    )
    dir: Direction = Field("asc", description="asc or desc.", examples=["desc"])


class ContingencyRetryIn(RecordRefIn):
    """A record of the queue to put out with the next pass."""
