"""A cart's schemas: how one is named, a new one, its abandonment, the cleanup of the expired ones, its list and what
it says."""

import datetime as dt
from decimal import Decimal
from uuid import UUID

from django.utils import timezone
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import field_validator, model_validator

from apps.cart_checkout.models import NAME_MAX_LENGTH, REASON_MAX_LENGTH
from apps.cart_checkout.schemas.fields import (
    A_CART,
    A_CART_BY_CODE,
    A_CART_BY_CUSTOMER,
    EXPIRY_PASSED,
    SAY_WHICH_CART,
    CartSort,
    CartStatus,
    Email,
    In,
    Page,
    PageIn,
    Said,
    SessionCode,
    _currency,
    _text,
)
from base.schemas.assistant import in_currency_of


class CartRefIn(In):
    cart_id: UUID | None = Field(
        None, description="The cart's id.", json_schema_extra={**A_CART, **in_currency_of("cart_checkout.cart.get", by="cart_id")}
    )
    session_token: SessionCode | None = Field(
        None,
        description="The cart's session code (e.g. sess_a1b2c3), when its id is not known.",
        json_schema_extra={
            **in_currency_of("cart_checkout.cart.get", by="session_token"),
            "name_of": "cart_id",
            **A_CART_BY_CODE,
        },
    )
    customer: Said | None = Field(
        None,
        title=gettext_noop("Customer"),
        description="The cart's customer, when neither its id nor its code is known: their exact email "
        "or part of their name (e.g. said aloud).",
        json_schema_extra={**in_currency_of("cart_checkout.cart.get", by="customer"), **A_CART_BY_CUSTOMER},
    )

    @model_validator(mode="after")
    def _said(self):
        if self.cart_id is None and self.session_token is None and self.customer is None:
            raise ValueError(str(SAY_WHICH_CART))
        return self


class CartIn(In):
    session_token: SessionCode = Field(
        description="The code that tells this visit apart (e.g. sess_a1b2c3), unique among the carts."
    )
    customer_email: Email = Field("", description="The customer's email; may be empty.")
    customer_name: _text(NAME_MAX_LENGTH) = Field("", description="The customer's name; may be empty.")
    currency: str | None = Field(
        None,
        max_length=8,
        description="ISO 4217 code (e.g. EUR). Leave it out unless the customer asked for another one: "
        "the cart then takes the business's currency.",
    )
    expires_at: dt.datetime | None = Field(
        None,
        description="When the cart expires (ISO 8601; without an offset, the business's time); empty: never.",
    )

    @field_validator("currency")
    @classmethod
    def _code(cls, value: str | None) -> str | None:
        return _currency(value)

    @field_validator("expires_at")
    @classmethod
    def _future(cls, value: dt.datetime | None) -> dt.datetime | None:
        if value is None:
            return None
        if timezone.is_naive(value):
            value = timezone.make_aware(value)
        if value <= timezone.now():
            raise ValueError(str(EXPIRY_PASSED))
        return value


class AbandonIn(CartRefIn):
    reason: _text(REASON_MAX_LENGTH) = Field(
        "", description="Why the customer did not finish, if known; it stays on the cart."
    )


class CleanupIn(In):
    """No parameters: the time is the Hub's."""


class CleanupOut(Schema):
    expired: int = Field(description="How many carts were marked as expired now.")


class CartListIn(PageIn):
    search: str | None = Field(
        None, max_length=200, description="Part of the session code, the customer's email or name."
    )
    session_token: str | None = Field(None, max_length=200, description="Part of the session code.")
    customer_email: str | None = Field(None, max_length=200, description="Part of the customer's email.")
    customer_name: str | None = Field(None, max_length=200, description="Part of the customer's name.")
    status: CartStatus | None = Field(
        None,
        description="Only this status: active, abandoned, converted or expired (an active cart past its "
        "expiry counts as expired).",
    )
    currency: str | None = Field(None, max_length=3, description="Only this currency (ISO 4217, e.g. EUR).")
    notes: str | None = Field(None, max_length=200, description="Part of the notes.")
    total_items_min: Decimal | None = Field(None, ge=0, description="Fewest items (sum of the quantities).")
    total_items_max: Decimal | None = Field(None, ge=0, description="Most items (sum of the quantities).")
    total_amount_min: int | None = Field(None, ge=0, description="Lowest total, in minor units of the business's currency (1250 is 12.50 with two decimals).", json_schema_extra={"money": True})
    total_amount_max: int | None = Field(None, ge=0, description="Highest total, in minor units of the business's currency (1250 is 12.50 with two decimals).", json_schema_extra={"money": True})
    expires_from: dt.datetime | None = Field(None, description="Expiring at this moment or later.")
    expires_to: dt.datetime | None = Field(None, description="Expiring at this moment or earlier.")
    last_activity_from: dt.datetime | None = Field(None, description="Last changed at this moment or later.")
    last_activity_to: dt.datetime | None = Field(None, description="Last changed at this moment or earlier.")
    created_from: dt.datetime | None = Field(None, description="Created at this moment or later.")
    created_to: dt.datetime | None = Field(None, description="Created at this moment or earlier.")
    sort: CartSort = Field(
        "-created_at", description="Order; a leading '-' reverses it. By default, the newest first."
    )


class CartOut(Schema):
    id: UUID = Field(description="The cart's id.")
    title: str = Field(description="How its list names it: its customer's email, else its session code.")
    session_token: str = Field(description="Its session code.")
    customer_email: str = Field(description="Its customer's email; may be empty.")
    customer_name: str = Field(description="Its customer's name; may be empty.")
    status: CartStatus = Field(description="Where it is; an active cart past its expiry reads as expired.")
    total_items: Decimal = Field(description="The sum of its lines' quantities.")
    total_amount: int = Field(
        description="The sum of its lines' totals, in minor units of its currency.",
        json_schema_extra={"money": True},
    )
    currency: str = Field(description="Its currency (ISO 4217), kept from its creation: never rewritten.")
    currency_decimals: int = Field(description="The decimals of its currency as the server counts them (0 in JPY).")
    expires_at: dt.datetime | None = Field(description="When it expires; empty: never.")
    last_activity_at: dt.datetime | None = Field(description="When its lines last changed.")
    notes: str = Field(description="Its notes.")
    abandon_reason: str = Field(description="Why it was abandoned; empty unless abandoned with a reason.")
    created_by: str = Field(description="Who created it.")
    updated_by: str = Field(description="Who changed it last.")
    created_at: dt.datetime = Field(description="When it was created.")
    updated_at: dt.datetime = Field(description="When it last changed.")


class CartPage(Page[CartOut]):
    pass
