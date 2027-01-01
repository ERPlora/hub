"""A payment from a table's page: whether its check may be paid now, the attempt with the form the customer's browser
posts to Redsys, and how the payment is going."""

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID

from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from apps.redsys.models import Payment

#: Why a check is not offered: the tables may not pay with the terminal here (``off``), the business does not charge in
#: euros (``currency``), it requires a customer on every sale (``customer_required``), nothing is left to charge
#: (``paid``), or the check was voided or joined with another (``closed``).
Reason = Literal["off", "currency", "customer_required", "paid", "closed"]
PaymentStatus = Literal[*Payment.Status.values]
D_PAYMENT_STATUS = (
    "`unconfirmed`: the customer went to Redsys's page and its confirmation has not arrived; `paid`: the check is "
    "charged; `not_paid`: the bank did not authorise it, the customer cancelled or a person marked it not paid; "
    "`refund_pending`: money of it is left to give back; `refunded` / `partly_refunded`: Redsys gave back all of it or "
    "a part; `test`: made with Redsys's test environment on the production Hub, it charged nothing."
)
CENTS = "in euro cents, taxes included"
D_STARTED_AT = "When the customer went to pay: ISO 8601, in UTC."
EXAMPLE_PAYMENT_ID = "0193f2a4-6c1e-7b3d-9f20-4a8e1c5d7b92"
#: A page of the Hub, never another site: where Redsys sends the customer back.
HubPath = Annotated[str, StringConstraints(pattern=r"^/([^/\s]\S*)?$", max_length=200)]


class In(Schema):
    model_config = ConfigDict(extra="forbid")


class OfferIn(In):
    order_id: UUID = Field(description="The table's open check in Sales.")


class CheckLineOut(Schema):
    id: UUID = Field(description="The check's line in Sales.")
    name: str = Field(description="Its name.")
    quantity: Decimal = Field(description="Its quantity.")
    unit: str = Field(description="The unit of its quantity.")
    modifiers: list[str] = Field(description="What it is ordered with.")
    components: list[str] = Field(description="The dishes of a set menu.")
    is_child: bool = Field(description="An option charged on a line of its own, under its dish.")
    amount: int = Field(description="What it comes to, in cents.", json_schema_extra={"money": True})


class OfferOut(Schema):
    payable: bool = Field(description="Whether the customer may pay it by card now.")
    reason: Reason | None = Field(description="Why not, when not.")
    order_id: UUID = Field(description="The check.")
    title: str = Field(description="The check's title in Sales, «Mesa 4».")
    version: int | None = Field(description="The check's version, to start the payment with.")
    lines: list[CheckLineOut] = Field(description="What is left to charge, line by line; none when it is not offered.")
    discount: int = Field(
        description="What the check's discount takes off, in cents.", json_schema_extra={"money": True}
    )
    total: int = Field(description="What the customer pays, in cents.", json_schema_extra={"money": True})
    currency: str = Field(description="The business's currency (ISO 4217).")


class StartIn(In):
    order_id: UUID = Field(description="The table's open check in Sales.")
    version: int = Field(ge=1, description="The check's version the customer had before them, as the offer gave it.")
    return_path: HubPath = Field(description="The table's page on the Hub, where Redsys sends the customer back.")


class SignedFormOut(Schema):
    """The three fields Redsys reads, by the names it gives them."""

    Ds_SignatureVersion: str
    Ds_MerchantParameters: str
    Ds_Signature: str


class StartOut(Schema):
    id: UUID = Field(description="The payment, which the page asks about while the customer pays.")
    url: str = Field(description="Redsys's payment page, where the browser posts the form.")
    fields: SignedFormOut = Field(description="The signed form.")


class StatusIn(In):
    id: UUID = Field(description="The payment the phone started.")


class StatusOut(Schema):
    id: UUID = Field(description="The payment.")
    order_id: UUID = Field(description="The check it pays, in Sales.")
    status: PaymentStatus = Field(description=D_PAYMENT_STATUS)
    amount: int = Field(description=f"What the customer pays, {CENTS}.", json_schema_extra={"money": True})
    started_at: datetime = Field(description=D_STARTED_AT)
