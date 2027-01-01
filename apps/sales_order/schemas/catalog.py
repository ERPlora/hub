"""Schemas of what a customer can order: the catalog and the products they usually order, each priced for them."""

import datetime as dt
from decimal import Decimal
from typing import Annotated
from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, ValidationInfo, field_validator

from apps.sales_order.schemas.orders import CUSTOMER_ID, ITS_TAX_CATEGORY, PageIn

Search = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]


class UsualIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"customer_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]})

    customer_id: UUID = Field(description=CUSTOMER_ID)


class CatalogIn(PageIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"customer_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01", "search": "beer"}]}
    )

    customer_id: UUID = Field(description=CUSTOMER_ID)
    search: Search | None = Field(None, description="Part of the product's name or SKU.")
    category_id: UUID | None = Field(None, description="Only the products of this category of Inventory.")


class ProductRow(Schema):
    product_id: UUID = Field(description="The product, in Inventory.")
    name: str = Field(description="Its name.")
    sku: str = Field(description="Its SKU; empty without one.")
    category_ids: list[UUID] = Field(description="Its categories, in Inventory.")
    unit: str = Field(description="The product's unit of measure.")
    weighed: bool = Field(description="Sold by weight: ordered in boxes, priced and invoiced by the kilo.")
    box_weight: Decimal | None = Field(description="Of one sold by weight, the kilos of a box, more or less.")
    price: int | None = Field(
        description="This customer's price before discount, without VAT, per price_quantity boxes (per kilo if sold by "
        "weight), in cents; none while no tax rule applies to its tax category here (no_tax_rule).",
        json_schema_extra={"money": True},
    )
    price_quantity: Decimal = Field(description="The boxes that price is for: those the product is priced for (a hundred screws); one box, or a kilo, for most.")
    discount: Decimal = Field(description="What the Price lists rule for its boxes takes off the line, %; 0 without one.")
    rule: str | None = Field(description="That rule's name; none without one.")
    tax_rate: Decimal | None = Field(description="Its VAT, %; none without a tax rule for its category.")
    surcharge_rate: Decimal | None = Field(
        description="The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one, none without "
        "a tax rule for its category."
    )
    no_tax_rule: str = Field(
        description="Of one that cannot be ordered yet, the tax rule it misses in Taxes › Rules, in a sentence; empty "
        "for any other."
    )
    tax_category_key: str = Field(description="Its tax category's key, in Taxes.", json_schema_extra=ITS_TAX_CATEGORY)
    tracks_stock: bool = Field(description="Whether Inventory counts its stock.")
    stock: Decimal = Field(description="What is left: boxes, or kilos of one sold by weight.")
    low_stock: bool = Field(description="It tracks its stock and is at its minimum or below, with some left.")
    out_of_stock: bool = Field(description="It tracks its stock and none is left: it can be ordered all the same.")
    last_boxes: int | None = Field(description="The boxes of it this customer ordered last time; none if never.")
    image_url: str = Field(description="Where its photo is served; empty: it has none.")


class LastOrderLine(Schema):
    product_id: UUID = Field(description="The product, in Inventory; one no longer sold has no row in rows.")
    boxes: int = Field(description="The boxes ordered of it.")


class LastOrder(Schema):
    id: UUID = Field(description="The order.")
    number: str = Field(description="Its number (P-2026-0142).")
    created_at: dt.datetime = Field(description="When it was taken: date and time, with its time zone.")
    lines: list[LastOrderLine] = Field(description="What it ordered, to send as the lines of a new order.")


class UsualOut(Schema):
    price_list: str | None = Field(description="The name of the price list that prices this customer, if any.")
    last_order: LastOrder | None = Field(
        description="The last order they made that is not cancelled, delivered or not; none if they never ordered."
    )
    rows: list[ProductRow] = Field(description="What they have ordered, the most ordered first, up to a hundred.")


class PricesIn(Schema):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "customer_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01",
                    "product_ids": ["0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c02", "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c03"],
                    "boxes": [6, 2],
                },
            ],
        }
    )

    customer_id: UUID = Field(description=CUSTOMER_ID)
    product_ids: list[UUID] = Field(min_length=1, max_length=100, description="The products to price.")
    boxes: list[Annotated[int, Field(ge=1, le=9999)]] = Field(
        description="The boxes of each of those products, in the same order: a volume price applies from its quantity."
    )

    @field_validator("boxes")
    @classmethod
    def one_per_product(cls, boxes: list[int], info: ValidationInfo) -> list[int]:
        if len(boxes) != len(info.data.get("product_ids", boxes)):
            raise ValueError("one number of boxes for each product")
        return boxes


class PricesOut(Schema):
    rows: list[ProductRow] = Field(
        description="Each of those products still on sale, priced for this customer for its boxes, in order."
    )


class CategoryRow(Schema):
    id: UUID = Field(description="The category, in Inventory.")
    name: str = Field(description="Its name.")


class CatalogOut(Schema):
    price_list: str | None = Field(description="The name of the price list that prices this customer, if any.")
    rows: list[ProductRow] = Field(description="The products of this page, by name, each priced for one box.")
    total: int = Field(description="How many products there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The products skipped before this page.")
    categories: list[CategoryRow] = Field(description="The categories of Inventory, in their order.")
