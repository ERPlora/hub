"""Schemas of the customers an order is taken for: each with their last order and what they still owe."""

import datetime as dt
from typing import Annotated
from uuid import UUID

from ninja import Field, Schema
from pydantic import StringConstraints

from apps.sales_order.schemas.orders import PageIn

Search = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class CustomersIn(PageIn):
    search: Search | None = Field(None, description="Part of the customer's name, tax ID or company.")
    customer_id: UUID | None = Field(None, description="Only this customer card.")


class CustomerRow(Schema):
    id: UUID
    name: str
    tax_id: str
    city: str
    last_order_at: dt.datetime | None = Field(description="When their last order that is not cancelled was taken.")
    owed: int | None = Field(
        description="What they still owe: their invoices issued and not paid, in cents; null for whoever does not see "
        "invoices.",
        json_schema_extra={"money": True},
    )
    overdue: int | None = Field(
        description="The part of it already past its due date, in cents; null as owed.", json_schema_extra={"money": True}
    )
    overdue_count: int | None = Field(description="How many of their invoices are past their due date; null as owed.")


class CustomersOut(Schema):
    rows: list[CustomerRow]
    total: int
    limit: int
    offset: int
    recent: list[CustomerRow] = Field(description="The three customers with the most recent orders.")
