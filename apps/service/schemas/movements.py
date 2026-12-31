"""Schemas of the movements of a voucher."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import model_validator

from apps.service.schemas.fields import SAY_WHICH_PACKAGE, Page, PageIn, Said, _named
from base.who_acted import says_platform

MovementKind = Literal[
    "held", "consumed", "released", "expired", "returned", "adjusted", "corrected"
]


class MovementListIn(PageIn):
    package_id: UUID | None = Field(
        None, description="The package whose movements are listed, by id."
    )
    package: Said | None = Field(None, description="The package, by name.")

    @model_validator(mode="after")
    def _said(self):
        _named(self.package_id, self.package, SAY_WHICH_PACKAGE)
        return self


class MovementOut(Schema):
    id: UUID
    kind: MovementKind = Field(
        description="held (a session reserved at the till), consumed (a session spent), released, expired, "
        "returned (given back by a refund or a void), adjusted (a courtesy) or corrected (sessions taken).",
        json_schema_extra={"choices_of": "movement_kind"},
    )
    at: datetime
    grant_id: UUID
    customer_id: UUID
    customer_name: str | None
    service_id: UUID | None
    service_name: str | None
    member_id: UUID | None = Field(
        description="The professional who did a session: the one said when it was spent outside the till, or who "
        "served its line of the sale (the check's when the line says nobody); null = nobody said (and on an adjustment)."
    )
    member_name: str | None
    sale_id: UUID | None
    sale_number: str | None = Field(
        description="The number Sales names the sale by (e.g. 20261123-0003); null when the reader cannot read that "
        "sale (Sales off, or a sale not theirs to see)."
    )
    appointment_id: UUID | None
    at_till: bool = Field(
        description="A session held for a line of a check and spent when the sale was charged; false = one spent "
        "outside the till, whose actor is who spent it and whose note says why (and on an adjustment)."
    )
    note: str
    actor: str
    by_platform: bool = says_platform("actor")
    uses_delta: int
    days_delta: int
    reason: str


MovementPage = Page[MovementOut]
