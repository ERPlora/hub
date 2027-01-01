"""Schemas of the movements of a voucher."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.service.schemas.fields import EX_PACKAGE, EX_PACKAGE_ID, SAY_WHICH_PACKAGE, Page, PageIn, Said, _named
from base.who_acted import says_platform

MovementKind = Literal[
    "held", "consumed", "released", "expired", "returned", "adjusted", "corrected"
]


class MovementListIn(PageIn):
    package_id: UUID | None = Field(
        None, description="The package whose movements are listed, by id.", examples=[EX_PACKAGE_ID]
    )
    package: Said | None = Field(None, description="The package, by name.", examples=[EX_PACKAGE])

    @model_validator(mode="after")
    def _said(self):
        _named(self.package_id, self.package, SAY_WHICH_PACKAGE)
        return self


class MovementOut(Schema):
    id: UUID = Field(description="The movement's id: a session's or an adjustment's.")
    kind: MovementKind = Field(
        description="held (a session reserved at the till), consumed (a session spent), released, expired, "
        "returned (given back by a refund or a void), adjusted (a courtesy) or corrected (sessions taken).",
        json_schema_extra={"choices_of": "movement_kind"},
    )
    at: datetime = Field(description="When it happened (ISO 8601, with its time zone).")
    grant_id: UUID = Field(description="The id of the voucher sold it belongs to.")
    customer_id: UUID = Field(description="The id of the voucher's owner (Customers).")
    customer_name: str | None = Field(description="The owner's name; null when the card is gone or may not be read.")
    service_id: UUID | None = Field(description="The id of the service the session paid; null = none said.")
    service_name: str | None = Field(description="The name of the service the session paid; null = none said.")
    member_id: UUID | None = Field(
        description="The professional who did a session: the one said when it was spent outside the till, or who "
        "served its line of the sale (the check's when the line says nobody); null = nobody said (and on an adjustment)."
    )
    member_name: str | None = Field(description="The full name of that professional; null = nobody said.")
    sale_id: UUID | None = Field(description="The id of the sale the session belongs to (Sales); null = none.")
    sale_number: str | None = Field(
        description="The number Sales names the sale by (e.g. 20261123-0003); null when the reader cannot read that "
        "sale (Sales off, or a sale not theirs to see)."
    )
    appointment_id: UUID | None = Field(
        description="The id of the appointment the session was spent on (Appointments); null = none."
    )
    at_till: bool = Field(
        description="A session held for a line of a check and spent when the sale was charged; false = one spent "
        "outside the till, whose actor is who spent it and whose note says why (and on an adjustment)."
    )
    note: str = Field(description="The note of a session spent outside the till; empty for none and on an adjustment.")
    actor: str = Field(description="Who did it, as the Hub names the person who acted.")
    by_platform: bool = says_platform("actor")
    uses_delta: int = Field(
        description="Sessions it moves: -1 for a session held or consumed, 0 for one released, expired or returned, "
        "and on an adjustment the sessions added (positive) or taken (negative)."
    )
    days_delta: int = Field(description="On an adjustment, days the expiry moved later; else 0.")
    reason: str = Field(
        description="Why: on an adjustment, in the operator's words; on a returned session, as the refund or the void "
        "says it; else empty."
    )


MovementPage = Page[MovementOut]
