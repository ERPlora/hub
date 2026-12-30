"""What a delivery names as its order, by the data the delivery takes, and what is found."""

from uuid import UUID

from ninja import Field, Schema

from apps.sales_order.schemas.orders import Number


class OrderSaidIn(Schema):
    """A pending order by its id or its number, or none (a new order)."""

    id: UUID | None = None
    number: Number | None = None


class OrderFoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when no order was said.")
    number: str = Field(description="Its number (P-2026-0142); empty when no order was said.")
