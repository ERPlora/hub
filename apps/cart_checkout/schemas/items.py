"""A cart line's schemas: what it says, its page, the cart with its lines, how one is named, a new one, its change of
quantity and its list."""

import datetime as dt
from decimal import Decimal
from typing import Any
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import field_validator, model_validator

from apps.cart_checkout.models import NAME_MAX_LENGTH, SKU_MAX_LENGTH
from apps.cart_checkout.schemas.carts import CartOut, CartRefIn
from apps.cart_checkout.schemas.fields import (
    A_LINE,
    QUANTITY_NOT_POSITIVE,
    SAY_WHICH_CART,
    FreeFields,
    In,
    ItemSort,
    Money,
    Page,
    PageIn,
    Quantity,
    Said,
    SessionCode,
    _text,
)


class ItemOut(Schema):
    id: UUID = Field(description="The line's id.")
    cart_id: UUID = Field(description="The id of its cart.")
    product_ref: str = Field(description="The product's reference, as the caller gave it.")
    product_name: str = Field(description="The product's name, as the caller gave it.")
    sku: str = Field(description="Its SKU; may be empty.")
    quantity: Decimal = Field(description="How many units.")
    unit_price: int = Field(
        description="The price of one unit, in minor units of the cart's currency.", json_schema_extra={"money": True}
    )
    line_total: int = Field(
        description="Quantity × price, rounded to the minor unit (half up).", json_schema_extra={"money": True}
    )
    currency: str = Field(description="Its cart's currency (ISO 4217), the one its price and its total are in.")
    currency_decimals: int = Field(description="The decimals of its currency as the server counts them (0 in JPY).")
    variant_attributes: dict[str, Any] = Field(description="Its variant (size, colour…).")
    created_at: dt.datetime = Field(description="When it was added.")
    updated_at: dt.datetime = Field(description="When it last changed.")


class ItemPage(Page[ItemOut]):
    pass


class CartDetailOut(CartOut):
    items: list[ItemOut] = Field(description="Its lines, in the order they were added.")


class ItemRefIn(In):
    item_id: UUID = Field(title=gettext_noop("Cart line"), description="The line's id.", json_schema_extra=A_LINE)


class ItemAddIn(CartRefIn):
    product_ref: Said = Field(description="The product's reference (free text, not checked against a catalog).")
    product_name: Said = Field(description="The product's name (free text).")
    sku: _text(SKU_MAX_LENGTH) = Field("", description="The product's SKU, if any.")
    quantity: Quantity = Field(
        description="How many units, above 0 and at most 1 000 000, up to three decimals (0.5 is half a unit)."
    )
    unit_price: Money = Field(
        description="The price of one unit in minor units of the cart's currency (as many as its currency_decimals: "
        "12.50 is 1250 with two, ¥1,250 is 1250), never "
        "negative; the caller says it."
    )
    variant_attributes: FreeFields = Field(
        default_factory=dict, description="The product's variant as free fields (e.g. {\"size\": \"M\"})."
    )

    @field_validator("quantity")
    @classmethod
    def _positive(cls, value: Decimal) -> Decimal:
        if value <= 0:
            raise ValueError(str(QUANTITY_NOT_POSITIVE))
        return value


class ItemUpdateIn(ItemRefIn):
    quantity: Quantity = Field(
        ge=0, description="The new quantity, at most 1 000 000, up to three decimals; 0 removes the line."
    )


class ItemChangeOut(Schema):
    item: ItemOut | None = Field(description="The line as it is now; empty when it was removed.")
    removed: bool = Field(description="Whether the line was removed.")
    cart: CartOut = Field(description="Its cart, with the totals recomputed.")


class ItemListIn(PageIn):
    cart_id: UUID | None = Field(None, description="The id of the cart whose lines to list.")
    session_token: SessionCode | None = Field(
        None,
        description="The session code of the cart whose lines to list, when its id is not known.",
        json_schema_extra={"name_of": "cart_id"},
    )
    search: str | None = Field(None, max_length=200, description="Part of the reference, the name or the SKU.")
    product_ref: str | None = Field(None, max_length=NAME_MAX_LENGTH, description="Only this product reference (whole).")
    product_name: str | None = Field(None, max_length=200, description="Part of the product's name.")
    sku: str | None = Field(None, max_length=200, description="Part of the SKU.")
    quantity_min: Decimal | None = Field(None, ge=0, description="Lowest quantity.")
    quantity_max: Decimal | None = Field(None, ge=0, description="Highest quantity.")
    unit_price_min: int | None = Field(None, ge=0, description="Lowest unit price, in minor units.", json_schema_extra={"money": True})
    unit_price_max: int | None = Field(None, ge=0, description="Highest unit price, in minor units.", json_schema_extra={"money": True})
    line_total_min: int | None = Field(None, ge=0, description="Lowest line total, in minor units.", json_schema_extra={"money": True})
    line_total_max: int | None = Field(None, ge=0, description="Highest line total, in minor units.", json_schema_extra={"money": True})
    sort: ItemSort = Field("created_at", description="Order; a leading '-' reverses it. By default, as added.")

    @model_validator(mode="after")
    def _said(self):
        if self.cart_id is None and self.session_token is None:
            raise ValueError(str(SAY_WHICH_CART))
        return self
