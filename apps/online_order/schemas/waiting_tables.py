"""Schemas of the tables with an order from their QR that waits for the staff (``online_order.order.waiting_tables``)."""

from uuid import UUID

from ninja import Schema
from pydantic import ConfigDict, Field


class WaitingTablesIn(Schema):
    model_config = ConfigDict(extra="forbid")


class WaitingTablesOut(Schema):
    table_ids: list[UUID] = Field(description="Each table with an order from its QR that waits, once.")
