"""Erasing a customer's personal data (CART_CHECKOUT-F14): the exact email that names them, and how many carts and
orders lost it."""

from typing import Annotated

from ninja import Field, Schema
from pydantic import AfterValidator

from apps.cart_checkout.models import EMAIL_MAX_LENGTH
from apps.cart_checkout.schemas.fields import In, _email, _text


class CustomerEraseIn(In):
    email: Annotated[_text(EMAIL_MAX_LENGTH, 1), AfterValidator(_email)] = Field(
        description="The customer's exact email (any case): every cart and order with it loses its personal data."
    )


class CustomerEraseOut(Schema):
    carts: int = Field(description="How many carts lost the customer's personal data (deleted ones too).")
    orders: int = Field(description="How many orders lost the customer's personal data.")
