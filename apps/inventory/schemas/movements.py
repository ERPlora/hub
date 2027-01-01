"""Schemas of the stock ledger: its list and how a movement reads."""

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.inventory.schemas.fields import EXAMPLE_PRODUCT_ID, Page, PageIn
from base.sensitive import COSTS
from base.who_acted import says_platform

MovementType = Literal["initial", "reception", "sale", "void", "count", "write_off", "refund"]
MovementSort = Literal[
    "created_at",
    "-created_at",
    "movement_type",
    "-movement_type",
    "qty",
    "-qty",
    "stock_after",
    "-stock_after",
]


MOVEMENT_TYPES = (
    "initial (the stock a product was created with), reception (goods received), sale (a paid sale or a delivered "
    "sales order), void (what a voided sale gives back), count (a stock count's difference), write_off (waste, "
    "breakage or own consumption) or refund (what a refund gives back)."
)


class MovementListIn(PageIn):
    search: str | None = Field(
        None,
        max_length=200,
        description="Part of the product's name or SKU, or of the reference.",
        examples=["croissant"],
    )
    movement_type: MovementType | None = Field(None, description=MOVEMENT_TYPES, examples=["write_off"])
    reference: str | None = Field(
        None,
        max_length=200,
        description="Part of the reference (the sale or the delivery note).",
        examples=["A-123"],
    )
    product_id: UUID | None = Field(
        None, description="Only the movements of this product, by its id.", examples=[EXAMPLE_PRODUCT_ID]
    )
    created_from: datetime | None = Field(
        None,
        description="Only movements made at or after this moment (ISO 8601, with its offset).",
        examples=["2026-12-01T00:00:00+01:00"],
    )
    created_to: datetime | None = Field(
        None,
        description="Only movements made at or before this moment (ISO 8601, with its offset).",
        examples=["2026-12-31T23:59:59+01:00"],
    )
    sort: MovementSort = Field(
        "-created_at",
        description="Order (most recent first by default); a leading '-' reverses it.",
        examples=["-created_at"],
    )


class MovementOut(Schema):
    id: UUID = Field(description="The movement's id.")
    product_id: UUID = Field(description="The id of the product it moved.")
    product_name: str = Field(description="The product's name.")
    sku: str = Field(description="The product's SKU.")
    movement_type: MovementType = Field(description=MOVEMENT_TYPES)
    qty: Decimal = Field(description="What the balance changed by (with its sign), in the product's unit.")
    stock_after: Decimal = Field(description="The balance it left, in the product's unit.")
    reason: str = Field(description="Why (counts and write-offs).")
    reference: str = Field(
        description="The sale (sales and voids) or the delivery note (receptions)."
    )
    reference_label: str = Field(
        description="The reference as a person reads it: for a sale, void or refund, the number of its ticket or "
        "invoice (or the sale's own number), and for a delivered sales order its number and its invoice's; empty when "
        "Inventory never learnt it; else the reference itself."
    )
    unit_cost: int | None = Field(
        description="What a unit cost when it moved, in cents of the business's currency; null when the product had no "
        "cost, when it was not noted and for whoever does not see the costs.",
        json_schema_extra={"money": True, **COSTS},
    )
    actor: str = Field(description="Who made it.")
    by_platform: bool = says_platform("actor")
    created_at: datetime = Field(description="When it was made (ISO 8601, with its offset).")


MovementPage = Page[MovementOut]
