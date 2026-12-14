"""The table's check on its page and paying it by card: what the check has left to pay, starting the payment and how
it is going.

The page names the table by its QR's code; the check is Sales', the payment Redsys's."""

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict

from . import MONEY

#: Why the check is not offered: Redsys's reasons (the tables may not pay here, ``off`` or ``currency``; the business
#: requires a customer on every sale, ``customer_required``; nothing is left to charge, ``paid``; the check was voided
#: or joined, ``closed``) and the table's own: no open check (``no_check``) or more than one (``split``).
Reason = Literal["off", "currency", "customer_required", "paid", "closed", "no_check", "split"]
#: How a payment is going, as Redsys keeps it.
PaymentStatus = Literal["unconfirmed", "paid", "not_paid", "refund_pending", "refunded", "partly_refunded", "test"]
CODE = Field(min_length=1, max_length=32, description="The code the table's QR carries.")


class TableCheckIn(Schema):
    model_config = ConfigDict(extra="forbid")

    code: str = CODE


class TableCheckLineOut(Schema):
    id: UUID = Field(description="The line, in Sales.")
    name: str = Field(description="What was served.")
    quantity: Decimal = Field(description="How many.")
    unit: str = Field(description="What the quantity counts.")
    modifiers: list[str] = Field(description="What it was served with.")
    components: list[str] = Field(description="The dishes of a set menu.")
    is_child: bool = Field(description="An option on a line of its own, under its dish.")
    amount: int = Field(description="What the line comes to.", json_schema_extra=MONEY)


class TableCheckOut(Schema):
    payable: bool = Field(description="Whether the customer may pay the table's check by card now.")
    reason: Reason | None = Field(description="Why not, when not.")
    order_id: UUID | None = Field(description="The table's open check, to pay; none when it may not be paid by card.")
    title: str = Field(description="The check's title, «Mesa 4».")
    version: int | None = Field(
        description="The check's version, to pay what the customer has before them; none when it may not be paid by card."
    )
    lines: list[TableCheckLineOut] = Field(
        description="What the table's open checks have left to charge, whoever rang each line up; none without one."
    )
    discount: int = Field(description="What the check's discount takes off.", json_schema_extra=MONEY)
    total: int = Field(description="What the table's check comes to.", json_schema_extra=MONEY)
    currency: str = Field(description="The business's currency (ISO 4217).")


class TablePayIn(TableCheckIn):
    order_id: UUID = Field(description="The table's check the customer pays, as the page read it.")
    version: int = Field(ge=1, description="The check's version the customer had before them.")


class TablePayOut(Schema):
    id: UUID = Field(description="The payment, which the page asks about while the customer pays.")
    url: str = Field(description="Redsys's payment page, where the browser posts the form.")
    fields: dict[str, str] = Field(description="The signed form's fields, by the names Redsys reads.")


class TablePaymentIn(TableCheckIn):
    id: UUID = Field(description="A payment this phone started from the table's page.")


class TablePaymentOut(Schema):
    id: UUID = Field(description="The payment.")
    status: PaymentStatus = Field(description="How it is going.")
    amount: int = Field(description="What the customer pays.", json_schema_extra=MONEY)
    started_at: datetime = Field(description="When the customer went to pay.")
