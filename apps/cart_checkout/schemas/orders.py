"""An order's schemas: how one is named, its failure, the checkout of a cart, its list and what it says."""

import datetime as dt
from typing import Annotated, Any
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, field_validator, model_validator

from apps.cart_checkout.models import METHOD_MAX_LENGTH, REASON_MAX_LENGTH
from apps.cart_checkout.schemas.carts import CartRefIn
from apps.cart_checkout.schemas.fields import (
    AN_ORDER,
    AN_ORDER_BY_NUMBER,
    NOTES_MAX_LENGTH,
    REASON_REQUIRED,
    SAY_WHICH_ORDER,
    Email,
    FreeFields,
    In,
    OrderSort,
    OrderStatus,
    Page,
    PageIn,
    Said,
    _text,
)


class OrderRefIn(In):
    order_id: UUID | None = Field(
        None, title=gettext_noop("Order"), description="The order's id.", json_schema_extra=AN_ORDER
    )
    order_number: Said | None = Field(
        None,
        description="The order's number (e.g. OS-20261014-0003), when its id is not known.",
        json_schema_extra={"name_of": "order_id", **AN_ORDER_BY_NUMBER},
    )

    @field_validator("order_number")
    @classmethod
    def _upper(cls, value: str | None) -> str | None:
        return value.upper() if value is not None else None

    @model_validator(mode="after")
    def _said(self):
        if self.order_id is None and self.order_number is None:
            raise ValueError(str(SAY_WHICH_ORDER))
        return self


class FailIn(OrderRefIn):
    reason: Annotated[str, StringConstraints(max_length=REASON_MAX_LENGTH)] = Field(
        description="Why the payment failed; required, it stays on the order."
    )

    @field_validator("reason")
    @classmethod
    def _reason(cls, value: str) -> str:
        if not value.strip():
            raise ValueError(str(REASON_REQUIRED))
        return value.strip()


class CheckoutIn(CartRefIn):
    customer_email: Email | None = Field(
        None, description="The customer's email for the order; without it, the cart's."
    )
    shipping_address: FreeFields = Field(
        default_factory=dict,
        description="Where to ship, as free fields (e.g. line1, city, postal_code, country); may be empty.",
    )
    billing_address: FreeFields | None = Field(
        None, description="Where to bill, as free fields; without it, the shipping address."
    )
    shipping_method: _text(METHOD_MAX_LENGTH) = Field("", description="How it is shipped (free text).")
    payment_method: _text(METHOD_MAX_LENGTH) = Field(
        "", description="How the customer pays (free text, e.g. «card», «transfer»); nothing is charged."
    )
    notes: _text(NOTES_MAX_LENGTH) = Field("", description="Notes of the order; may be empty.")


class OrderListIn(PageIn):
    search: str | None = Field(None, max_length=200, description="Part of the order number or the email.")
    cart_id: UUID | None = Field(None, description="Only the orders of this cart.")
    order_number: str | None = Field(None, max_length=200, description="Part of the order number.")
    customer_email: str | None = Field(None, max_length=200, description="Part of the customer's email.")
    shipping_method: str | None = Field(None, max_length=METHOD_MAX_LENGTH, description="Only this shipping method (whole).")
    payment_method: str | None = Field(None, max_length=200, description="Part of the payment method.")
    status: OrderStatus | None = Field(
        None, description="Only this status: initiated, paid, failed or completed."
    )
    currency: str | None = Field(None, max_length=3, description="Only this currency (ISO 4217, e.g. EUR).")
    notes: str | None = Field(None, max_length=200, description="Part of the notes.")
    total_amount_min: int | None = Field(None, ge=0, description="Lowest total, in minor units of the business's currency (1250 is 12.50 with two decimals).", json_schema_extra={"money": True})
    total_amount_max: int | None = Field(None, ge=0, description="Highest total, in minor units of the business's currency (1250 is 12.50 with two decimals).", json_schema_extra={"money": True})
    placed_from: dt.datetime | None = Field(None, description="Initiated at this moment or later.")
    placed_to: dt.datetime | None = Field(None, description="Initiated at this moment or earlier.")
    paid_from: dt.datetime | None = Field(None, description="Marked as paid at this moment or later.")
    paid_to: dt.datetime | None = Field(None, description="Marked as paid at this moment or earlier.")
    completed_from: dt.datetime | None = Field(None, description="Completed at this moment or later.")
    completed_to: dt.datetime | None = Field(None, description="Completed at this moment or earlier.")
    created_from: dt.datetime | None = Field(None, description="Created at this moment or later.")
    created_to: dt.datetime | None = Field(None, description="Created at this moment or earlier.")
    sort: OrderSort = Field(
        "-created_at", description="Order; a leading '-' reverses it. By default, the newest first."
    )


class OrderOut(Schema):
    id: UUID = Field(description="The order's id.")
    cart_id: UUID = Field(description="The id of the cart it was made from.")
    session_token: str = Field(description="The session code of that cart.")
    order_number: str = Field(description="Its number, OS-YYYYMMDD-NNNN.")
    customer_email: str = Field(description="Its customer's email.")
    shipping_address: dict[str, Any] = Field(description="Where to ship (free fields).")
    billing_address: dict[str, Any] = Field(description="Where to bill (free fields).")
    shipping_method: str = Field(description="How it is shipped; may be empty.")
    payment_method: str = Field(description="How the customer pays; may be empty.")
    status: OrderStatus = Field(description="Where it is: initiated, paid, failed or completed.")
    total_amount: int = Field(
        description="The cart's total when it was initiated, in minor units of its currency.",
        json_schema_extra={"money": True},
    )
    currency: str = Field(description="Its currency (ISO 4217): its cart's, never rewritten.")
    currency_decimals: int = Field(description="The decimals of its currency as the server counts them (0 in JPY).")
    notes: str = Field(description="Its notes.")
    failure_reason: str = Field(description="Why it failed; empty unless failed.")
    placed_at: dt.datetime | None = Field(description="When it was initiated.")
    paid_at: dt.datetime | None = Field(description="When it was marked as paid.")
    failed_at: dt.datetime | None = Field(description="When it was marked as failed.")
    completed_at: dt.datetime | None = Field(description="When it was completed.")
    created_by: str = Field(description="Who initiated it.")
    updated_by: str = Field(description="Who changed it last.")
    created_at: dt.datetime = Field(description="When it was created.")
    updated_at: dt.datetime = Field(description="When it last changed.")


class OrderPage(Page[OrderOut]):
    pass
