"""Schemas of the orders: their lines, an order to save, change or deliver, how it is paid, and how an order reads."""

import datetime as dt
from decimal import Decimal
from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, ValidationInfo, field_validator

from base.attempt_key import AttemptIn
from base.schemas.assistant import SYSTEM_DATUM, names
from base.who_acted import PersonName

T = TypeVar("T")

Status = Literal["pending", "invoiced", "cancelled"]
Payment = Literal["credit", "cash", "transfer"]
#: How an order's invoice is paid today, as Invoicing says it.
PaymentStatus = Literal["due", "overdue", "paid", "cancelled"]
#: The days an invoice on credit falls due in.
Terms = Literal[15, 30, 60]
Number = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=20)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=2000)]
Kilos = Annotated[Decimal, Field(gt=0, max_digits=15, decimal_places=3)]

T_ORDER = gettext_noop("Order")
T_KILOS = gettext_noop("Real kilos")
T_DAYS = gettext_noop("Days to pay")
T_VERSION = gettext_noop("Order version")
NO_ORDER = _("Say which order: its number.")
SAME_PRODUCT = _("Each product goes on one line: add its boxes to the line it already has.")
NO_LINES = _("Say the lines of the order.")
CUSTOMER_ID = "The customer's card id (Customers): customer.customer.list finds it by name or tax ID."
# The assistant's card names each record a write takes by these reads, never by its id.
AN_ORDER = names("sales_order.order.get", by="id", name=("number",))
A_CUSTOMER = names("customer.customer.detail")
A_PRODUCT = names("inventory.product.get")
# Taxes names a tax category by its key; the order keeps the key its line was priced with.
ITS_TAX_CATEGORY = names("tax.category.get", by="key", name=("display_name",))
BY_ITS_NUMBER = {"name_of": "id", **names("sales_order.order.get", by="number", name=("number",), unless=("id",))}
# A delivery checks the order it names with sales_order.order.find, which also takes a new order (none named).
DELIVERED_BY_ITS_NUMBER = {
    "name_of": "id",
    **names("sales_order.order.find", by="number", name=("number",), unless=("id",)),
}
LINES = (
    "The lines, 1 to 100, each a product (its id in Inventory: inventory.product.list finds it) and its boxes; a "
    "product goes on one line."
)
DELIVERY = "The day it is delivered (YYYY-MM-DD), today or later; left out, the next weekday."
STATUS = (
    "pending: saved and still to deliver, without an invoice; invoiced: delivered, with its invoice issued; cancelled: "
    "called off before its delivery, without an invoice."
)


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="How many rows to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="How many there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped before this page.")


class LineIn(Schema):
    product_id: UUID = Field(description="The product's id in Inventory.", json_schema_extra=A_PRODUCT)
    boxes: int = Field(ge=1, le=9999, description="How many boxes: the product is the box.")
    discount: Decimal | None = Field(
        None,
        ge=0,
        le=100,
        max_digits=5,
        decimal_places=2,
        description="Discount typed for the line, % (0 to 100); none, the one of the Price lists rule for its boxes, if any.",
    )


def one_line_per_product(lines: list[LineIn] | None) -> list[LineIn] | None:
    if lines is not None and len({line.product_id for line in lines}) != len(lines):
        raise ValueError(str(SAME_PRODUCT))
    return lines


Lines = Annotated[list[LineIn], Field(min_length=1, max_length=100)]


class OrderIn(AttemptIn):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "customer_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01",
                    "lines": [
                        {"product_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c02", "boxes": 6},
                        {"product_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c03", "boxes": 2, "discount": "5"},
                    ],
                    "delivery_date": "2027-03-18",
                    "note": "Deliver before 11:00",
                },
            ],
        }
    )

    customer_id: UUID = Field(description=CUSTOMER_ID, json_schema_extra=A_CUSTOMER)
    lines: Lines = Field(description=LINES)
    delivery_date: dt.date | None = Field(None, description=DELIVERY)
    note: Note = Field("", description="A note for the delivery.")

    @field_validator("lines")
    @classmethod
    def _one_line_per_product(cls, lines: list[LineIn]) -> list[LineIn]:
        return one_line_per_product(lines)


class OrderRefIn(Schema):
    """An order, by its id or by its number (P-2026-0142), as a person says it; the id wins."""

    model_config = ConfigDict(json_schema_extra={"examples": [{"number": "P-2027-0142"}]})

    id: UUID | None = Field(None, title=T_ORDER, description="The order's id.", json_schema_extra=AN_ORDER)
    number: Number | None = Field(
        None,
        validate_default=True,
        title=T_ORDER,
        description="The order's number (P-2026-0142), when its id is not known.",
        json_schema_extra=BY_ITS_NUMBER,
    )

    @field_validator("number")
    @classmethod
    def _said(cls, value: str | None, info: ValidationInfo) -> str | None:
        if value is None and "id" in info.data and info.data["id"] is None:
            raise ValueError(str(NO_ORDER))
        return value


class OrderSaidIn(Schema):
    """A pending order by its id or its number, or none (a new order)."""

    id: UUID | None = None
    number: Number | None = None


class OrderFoundOut(Schema):
    id: UUID | None = Field(description="Its id; none when no order was said.")
    number: str = Field(description="Its number (P-2026-0142); empty when no order was said.")


class OrderPatchIn(OrderRefIn):
    """Only what is sent changes; the lines sent replace all of them."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "number": "P-2027-0142",
                    "lines": [
                        {"product_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c02", "boxes": 6},
                        {"product_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c03", "boxes": 2, "discount": "5"},
                    ],
                },
            ],
        }
    )

    lines: Lines | None = Field(
        None, description=LINES + " They replace all the ones the order has; left out, it keeps them."
    )
    delivery_date: dt.date | None = Field(
        None, description="The new day it is delivered (YYYY-MM-DD), today or later; left out, it keeps the one it has."
    )
    note: Note | None = Field(None, description="A note for the delivery; empty removes it.")

    @field_validator("lines")
    @classmethod
    def _one_line_per_product(cls, lines: list[LineIn] | None) -> list[LineIn] | None:
        return one_line_per_product(lines)


class WeightIn(Schema):
    product_id: UUID = Field(description="The product of a line sold by weight.", json_schema_extra=A_PRODUCT)
    kilos: Kilos = Field(description="Its real kilos, as weighed.")


class DeliverIn(AttemptIn):
    """A pending order (its id or number), or a new one (its customer and lines), saved in the same step; with its
    lines too, a pending order is changed to them first."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "number": "P-2027-0142",
                    "weights": [{"product_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c02", "kilos": "12.350"}],
                    "payment": "credit",
                    "days": 30,
                },
            ],
        }
    )

    id: UUID | None = Field(None, title=T_ORDER, description="A pending order's id.", json_schema_extra=AN_ORDER)
    customer_id: UUID | None = Field(None, description="For a new order: " + CUSTOMER_ID, json_schema_extra=A_CUSTOMER)
    number: Number | None = Field(
        None,
        validate_default=True,
        title=T_ORDER,
        description="A pending order's number (P-2026-0142).",
        json_schema_extra=DELIVERED_BY_ITS_NUMBER,
    )
    lines: Lines | None = Field(
        None,
        validate_default=True,
        description=LINES + " A new order needs them; on a pending order they replace all the ones it has, and left "
        "out it keeps them.",
    )
    delivery_date: dt.date | None = Field(
        None,
        description="The day it is delivered (YYYY-MM-DD), today or later; left out, a pending order keeps the one it has "
        "and a new one takes the next weekday.",
    )
    note: Note | None = Field(None, description="A note for the delivery.")
    order_version: int | None = Field(
        None,
        ge=1,
        title=T_VERSION,
        description="Of a pending order, its version as the screen read it: a newer one delivers nothing.",
        json_schema_extra=SYSTEM_DATUM,
    )
    weights: list[WeightIn] = Field(
        default_factory=list, max_length=100, title=T_KILOS, description="The real kilos of every line sold by weight."
    )
    payment: Payment = Field(
        description="How it is paid: credit (the invoice falls due in «days»), cash or transfer (paid now)."
    )
    days: Terms = Field(30, title=T_DAYS, description="On credit, the days the invoice falls due in: 15, 30 or 60.")

    @field_validator("number")
    @classmethod
    def _said(cls, value: str | None, info: ValidationInfo) -> str | None:
        """A pending order by its id or number, or a new one by its customer."""
        if value is None and info.data.get("id") is None and info.data.get("customer_id") is None:
            raise ValueError(str(NO_ORDER))
        return value

    @field_validator("lines")
    @classmethod
    def _lines_of_a_new_order(cls, lines: list[LineIn] | None, info: ValidationInfo) -> list[LineIn] | None:
        named = info.data.get("id") is not None or info.data.get("number") is not None
        if lines is None and not named and info.data.get("customer_id") is not None:
            raise ValueError(str(NO_LINES))
        return one_line_per_product(lines)


class OrderListIn(PageIn):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"status": "pending", "search": "Bar La Plaza"},
                {"customer_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01", "limit": 1},
            ],
        }
    )

    search: str | None = Field(None, max_length=120, description="Part of the order's number or of its customer's name.")
    status: Status | None = Field(None, description="Only those in this status. " + STATUS)
    customer_id: UUID | None = Field(None, description="Only the orders of this customer. " + CUSTOMER_ID)
    sort: Literal["created_at", "number", "customer_name", "delivery_date", "total_amount", "status"] = Field(
        "created_at", description="Column to sort by."
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class LineOut(Schema):
    id: UUID = Field(description="The line.")
    product_id: UUID = Field(description="Its product, in Inventory.")
    name: str = Field(description="The product's name when the line was priced.")
    sku: str = Field(description="The product's SKU when the line was priced; empty without one.")
    unit: str = Field(description="The product's unit of measure.")
    boxes: int = Field(description="How many boxes were ordered.")
    weighed: bool = Field(description="Sold by weight: its price is per kilo.")
    box_weight: Decimal | None = Field(description="Of a line sold by weight, the kilos of a box, more or less.")
    kilos: Decimal | None = Field(description="Of a line sold by weight, its real kilos once weighed.")
    unit_price: int = Field(
        description="Without VAT, per price_quantity boxes or per kilo, before the discount, in cents.",
        json_schema_extra={"money": True},
    )
    price_quantity: Decimal = Field(description="The boxes that price is for: those the product is priced for (a hundred screws); one box, or a kilo, for most.")
    discount: Decimal = Field(description="What is taken off the line, %; 0 without a discount.")
    rule: str = Field(description="The Price lists rule the discount comes from; empty when it was typed or there is none.")
    discount_typed: bool = Field(description="Whether the discount was typed in the line: it stays when the order is changed, also a 0.")
    tax_rate: Decimal = Field(description="Its VAT, %, without the equivalence surcharge.")
    surcharge_rate: Decimal = Field(description="The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one.")
    tax_category_key: str = Field(description="Its tax category's key, in Taxes.", json_schema_extra=ITS_TAX_CATEGORY)
    amount: int = Field(
        description="Without VAT, after the discount, in cents; estimated while it waits to be weighed.",
        json_schema_extra={"money": True},
    )


class RateOut(Schema):
    rate: Decimal = Field(description="The VAT rate, %, without the equivalence surcharge.")
    base: int = Field(description="The base without VAT at this rate, in cents.", json_schema_extra={"money": True})
    tax: int = Field(description="The VAT at this rate, in cents.", json_schema_extra={"money": True})
    estimated: bool = Field(
        description="Some line at this rate still waits for its real kilos: its figures are an estimate."
    )
    surcharge_rate: Decimal = Field(description="The equivalence surcharge on the same base, %; 0 without one.")
    surcharge: int = Field(description="That surcharge, in cents, closed apart from the VAT.", json_schema_extra={"money": True})


class OrderRow(Schema):
    id: UUID = Field(description="The order.")
    number: str = Field(description="Its number (P-2026-0142).")
    status: Status = Field(description=STATUS)
    customer_id: UUID = Field(description="Its customer's card, in Customers.")
    customer_name: str = Field(
        description="The customer's name when it was taken; empty once their personal data is erased."
    )
    taken_by_name: PersonName = Field(description="The sales rep who took it.")
    created_at: dt.datetime = Field(description="When it was taken: date and time, with its time zone.")
    delivery_date: dt.date = Field(description="The day it is to be delivered (YYYY-MM-DD).")
    total_amount: int = Field(
        description="What the customer pays, VAT and surcharge included, in cents.", json_schema_extra={"money": True}
    )
    estimated: bool = Field(description="Some line still waits for its real kilos: the total is an estimate.")
    invoice_number: str = Field(
        description="The number of the invoice its delivery issued; empty until it is invoiced."
    )


class OrderOut(OrderRow):
    note: str = Field(description="The note for the delivery; empty: none.")
    base_amount: int = Field(description="Its total without VAT, in cents.", json_schema_extra={"money": True})
    tax_amount: int = Field(
        description="Its VAT, with the equivalence surcharge, in cents.", json_schema_extra={"money": True}
    )
    to_weigh: int = Field(description="Lines sold by weight still without their real kilos.")
    tax_changed: bool = Field(
        description="Of a pending order, whether the VAT of a line changed since it was taken: its figures are those of "
        "today's VAT, the one its invoice will take."
    )
    invoice_id: UUID | None = Field(description="Its invoice, in Invoicing; none until it is invoiced.")
    payment: Payment | Literal[""] = Field(
        description="How it is paid: credit (by due_date), cash or transfer (paid on delivery); empty until it is invoiced."
    )
    due_date: dt.date | None = Field(description="The day its invoice is due (YYYY-MM-DD); none when it has none.")
    payment_status: PaymentStatus | None = Field(
        description="How its invoice is paid today, as Invoicing says it: due (by due_date), overdue, paid, or "
        "cancelled (rectified whole). None before it is invoiced, or for whoever does not see its invoice."
    )
    updated_at: dt.datetime = Field(description="When it last changed: date and time, with its time zone.")
    version: int = Field(description="Goes up with each change of its lines, delivery or note: send it to deliver it.")
    lines: list[LineOut] = Field(description="Its lines, in their order.")
    rates: list[RateOut] = Field(description="Its VAT, closed once per rate, the highest first.")


OrderPage = Page[OrderRow]


class ReactionOut(Schema):
    changed: int = Field(description="How many orders the reaction changed.")
