"""Schemas of what each customer still owes: the customers asked and, for each one that owes something, how much and
how much of it is past its due date."""

from typing import Annotated
from uuid import UUID

from ninja import Field, Schema

from apps.invoice.schemas.fields import A_CUSTOMER


class OwedIn(Schema):
    customer_ids: list[Annotated[UUID, Field(json_schema_extra=A_CUSTOMER)]] = Field(
        min_length=1, max_length=100, description="The customer cards asked about, 1 to 100."
    )


class OwedRow(Schema):
    customer_id: UUID = Field(json_schema_extra=A_CUSTOMER)
    owed: int = Field(description="What they still owe, in cents.", json_schema_extra={"money": True})
    overdue: int = Field(description="The part of it past its due date, in cents.", json_schema_extra={"money": True})
    overdue_count: int = Field(description="How many of their invoices are past their due date.")


class OwedOut(Schema):
    rows: list[OwedRow] = Field(description="One per customer that owes something; the others are left out.")
