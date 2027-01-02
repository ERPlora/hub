"""Schemas of the stock: receptions, counts, write-offs, the products low on stock and the summary."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.inventory.schemas.fields import (
    MAX_BATCH,
    Cents,
    Page,
    PageIn,
    ProductSearch,
    Quantity,
    UnitCode,
    _ProductLineRef,
    _text,
)
from base.attempt_key import AttemptIn
from base.sensitive import COSTS

LowStockSort = Literal[
    "name",
    "-name",
    "sku",
    "-sku",
    "stock",
    "-stock",
    "low_stock_threshold",
    "-low_stock_threshold",
]

Reason = _text(500, 3)


class LowStockListIn(PageIn):
    search: ProductSearch = None
    sku: str | None = Field(None, max_length=64, description="This exact SKU.", examples=["10042"])
    stock_min: Quantity | None = Field(None, description="Lowest stock, in each product's unit.", examples=[0])
    stock_max: Quantity | None = Field(None, description="Highest stock, in each product's unit.", examples=[5])
    sort: LowStockSort = Field(
        "stock",
        description="Order (the one with less first by default); a leading '-' reverses it.",
        examples=["stock"],
    )


class SummaryIn(Schema):
    pass


class ReceiveLineIn(_ProductLineRef):
    qty: Quantity = Field(gt=0, description="Quantity received, in the product's unit.", examples=[24])
    unit_cost: Cents | None = Field(
        None,
        description="Cost per unit in cents of the business's currency; it becomes the product's cost, and null keeps "
        "the cost the product had. Only whoever sees the costs sends one.",
        json_schema_extra=COSTS,
        examples=[45],
    )


class ReceiveIn(AttemptIn, Schema):
    items: list[ReceiveLineIn] = Field(
        min_length=1,
        max_length=MAX_BATCH,
        title=gettext_noop("Products"),
        description="The products received, 100 lines at most.",
        examples=[[{"product": "Croissant", "qty": 24, "unit_cost": 45}, {"product": "Café en grano 1 kg", "qty": 2}]],
    )
    reference: _text(200) = Field("", description="The delivery note's number.", examples=["A-123"])


class CountIn(_ProductLineRef):
    stock: Quantity = Field(
        ge=0,
        title=gettext_noop("Counted stock"),
        description="What there really is, in the product's unit: the total counted, not the difference.",
        examples=[12],
    )
    reason: Reason = Field(description="Why (3 to 500 characters).", examples=["Monthly count"])


class WriteOffIn(AttemptIn, _ProductLineRef):
    qty: Quantity = Field(gt=0, description="Quantity written off, in the product's unit.", examples=[3])
    reason: Reason = Field(
        description="Why: waste, breakage, own consumption… (3 to 500 characters).", examples=["Went stale"]
    )


class LowStockOut(Schema):
    id: UUID = Field(description="The product's id.")
    name: str = Field(description="Name.")
    sku: str = Field(description="SKU.")
    stock: Decimal = Field(description="Current stock.")
    low_stock_threshold: Decimal = Field(description="Its threshold.")
    is_sold_out: bool = Field(description="Marked sold out: only then the till does not offer it.")
    unit: UnitCode = Field(description="Unit of measure.")
    price_quantity: Decimal = Field(description="Quantity the price refers to.")
    pricing_unit: UnitCode = Field(description="Unit the price refers to.")


LowStockPage = Page[LowStockOut]


class SummaryOut(Schema):
    products_tracked: int = Field(description="Active articles with stock control.", examples=[48])
    products_in_stock: int = Field(description="Of them, with stock above zero.", examples=[41])
    products_out_of_stock: int = Field(description="Of them, at zero or below.", examples=[7])
    products_low_stock: int = Field(description="Of them, at or under their threshold.", examples=[5])
    products_without_cost: int = Field(description="Of them, without a cost: the value is partial.", examples=[3])
    stock_value: int | None = Field(
        description="Σ cost × stock of the ones in stock, in cents of the business's currency; null for whoever does "
        "not see the costs.",
        json_schema_extra={"money": True, **COSTS},
        examples=[184650],
    )
    active_products: int = Field(description="Every active product, services included.", examples=[62])
