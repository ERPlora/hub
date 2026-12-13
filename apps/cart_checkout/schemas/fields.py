"""What the cart_checkout app's schemas share: the limits of money, quantities and free fields, the messages of a
refused input, the assistant's marks, the statuses and sort orders, the field types, the closed input and the page."""

from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar

import pycountry
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import validate_email
from django.utils.translation import gettext_lazy as _
from django.utils.translation import pgettext_lazy
from ninja import Field, Schema
from pydantic import AfterValidator, ConfigDict, StringConstraints

from apps.cart_checkout.models import EMAIL_MAX_LENGTH, NAME_MAX_LENGTH, OWN, SESSION_MAX_LENGTH
from base.schemas.assistant import names

T = TypeVar("T")

#: Ninety-nine billion units of a currency with two decimals: far above any cart, inside a bigint.
MAX_AMOUNT = 9_999_999_999_999
#: The most units one line may carry: a million, far above any cart, so a sum never leaves a bigint.
MAX_QUANTITY = 1_000_000
NOTES_MAX_LENGTH = 2000
#: How many free fields an address or a line's variant may carry, and how long each value is.
MAX_FREE_FIELDS = 20
FREE_VALUE_MAX_LENGTH = 255

EMAIL_INVALID = pgettext_lazy(OWN, "Enter a valid email.")
CURRENCY_UNKNOWN = _("That is not a currency code (ISO 4217, such as EUR).")
EXPIRY_PASSED = _("The expiry must be in the future.")
QUANTITY_NOT_POSITIVE = _("The quantity must be greater than 0.")
REASON_REQUIRED = _("Say why the order failed: the reason stays on the order.")
SAY_WHICH_CART = _("Say which cart: its id, its session code, or its customer's email or name.")
SAY_WHICH_ORDER = _("Say which order: its id, or its number.")

# The assistant's card names the record a write acts on by these reads (base/assistant/cards.py ``REFERS``), run as whoever
# asks, never by its id: a cart by its session code, as the Carts list and «Delete the cart …?» say it; a line by its
# product; an order by its number, as the Orders list.
A_CART = names("cart_checkout.cart.get", by="cart_id", name=("session_token",))
A_LINE = names("cart_checkout.item.get", by="item_id", name=("product_name",))
AN_ORDER = names("cart_checkout.order.get", by="order_id", name=("order_number",))
# What a person says of a cart or an order, read as the write finds it, the same read the write checks it with before
# the card: a cart by its code, or its customer in full («ana» is «Ana García»); an order by its number.
A_CART_BY_CODE = names("cart_checkout.cart.find", by="session_token", name=("session_token",), as_said=True)
A_CART_BY_CUSTOMER = names(
    "cart_checkout.cart.find", by="customer", name=("customer",), as_said=True, unless=("cart_id", "session_token")
)
AN_ORDER_BY_NUMBER = names("cart_checkout.order.find", by="order_number", name=("order_number",), as_said=True)

CartStatus = Literal["active", "abandoned", "converted", "expired"]
OrderStatus = Literal["initiated", "paid", "failed", "completed"]
CartSort = Literal[
    "session_token", "-session_token",
    "customer_email", "-customer_email",
    "customer_name", "-customer_name",
    "status", "-status",
    "total_items", "-total_items",
    "total_amount", "-total_amount",
    "currency", "-currency",
    "expires_at", "-expires_at",
    "last_activity_at", "-last_activity_at",
    "created_at", "-created_at",
]  # fmt: skip
ItemSort = Literal[
    "product_ref", "-product_ref",
    "product_name", "-product_name",
    "sku", "-sku",
    "quantity", "-quantity",
    "unit_price", "-unit_price",
    "line_total", "-line_total",
    "created_at", "-created_at",
]  # fmt: skip
OrderSort = Literal[
    "order_number", "-order_number",
    "customer_email", "-customer_email",
    "shipping_method", "-shipping_method",
    "payment_method", "-payment_method",
    "status", "-status",
    "placed_at", "-placed_at",
    "paid_at", "-paid_at",
    "completed_at", "-completed_at",
    "total_amount", "-total_amount",
    "created_at", "-created_at",
]  # fmt: skip


def _text(max_length: int, min_length: int = 0) -> type[str]:
    return Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length),
    ]


def _email(value: str) -> str:
    if value:
        try:
            validate_email(value)
        except DjangoValidationError:
            raise ValueError(str(EMAIL_INVALID)) from None
    return value


Email = Annotated[_text(EMAIL_MAX_LENGTH), AfterValidator(_email)]
SessionCode = _text(SESSION_MAX_LENGTH, 1)
Said = _text(NAME_MAX_LENGTH, 1)
Quantity = Annotated[Decimal, Field(max_digits=15, decimal_places=3, le=MAX_QUANTITY)]
Money = Annotated[int, Field(ge=0, le=MAX_AMOUNT, json_schema_extra={"money": True})]
FreeValue = Annotated[str, StringConstraints(max_length=FREE_VALUE_MAX_LENGTH)]
FreeFields = Annotated[dict[str, FreeValue], Field(max_length=MAX_FREE_FIELDS)]


def _currency(value: str | None) -> str | None:
    code = (value or "").strip().upper()
    if not code:
        return None
    if len(code) != 3 or pycountry.currencies.get(alpha_3=code) is None:
        raise ValueError(str(CURRENCY_UNKNOWN))
    return code


class In(Schema):
    """Every input refuses a field it does not declare (a filter or a field that does not exist)."""

    model_config = ConfigDict(extra="forbid")


# Pages: every list is paginated, limit ≤ 100.


class PageIn(In):
    limit: int = Field(50, ge=1, le=100, description="How many rows to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped before this page.")
