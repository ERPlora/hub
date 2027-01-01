"""Money of an online payment to give back: what Sales tells of a sale refunded or voided, the refund taken to ask Redsys
for it and what Redsys answered, and what a person decides of one Redsys has not made."""

from typing import Annotated
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints

from apps.redsys.models import CODE_LENGTH
from apps.redsys.schemas.listing import D_REFUND_STATUS, EXAMPLE_REFUND_ID, PaymentRefundOut, RefundStatus
from apps.redsys.schemas.payments import D_PAYMENT_STATUS, EXAMPLE_PAYMENT_ID, In, PaymentStatus
from base.schemas.assistant import names

A_REFUND = names("redsys.refund.get", name=("title", "order_number"))


class SalePayload(Schema):
    """What this app reads of an event of Sales; the rest is left out."""

    model_config = ConfigDict(extra="ignore")


class ReturnedIn(SalePayload):
    method_id: UUID = Field(description="The method the money goes back by.")
    amount: int = Field(description="What goes back by it, in cents.", json_schema_extra={"money": True})


class SaleBackIn(SalePayload):
    sale_id: UUID = Field(description="The sale refunded or voided in Sales.")
    refund_id: UUID | None = Field(None, description="Sales' refund; none when the sale was voided.")
    payments: list[ReturnedIn] = Field(default_factory=list, description="What the refund gives back by each method.")


class RequestOut(Schema):
    id: UUID | None = Field(description="The refund asked of Redsys; none when nothing goes back by it.")


class RefundRefIn(In):
    id: UUID = Field(description="The refund.")


class SettleIn(In):
    id: UUID = Field(
        title=gettext_noop("Refund"),
        description="The refund, as redsys.payment.get lists it in the payment's refunds.",
        json_schema_extra=A_REFUND,
        examples=[EXAMPLE_REFUND_ID],
    )


class RefundOut(PaymentRefundOut):
    payment_id: UUID = Field(description="Its online payment.")
    title: str = Field(description="The check's title in Sales, «Mesa 4».")
    order_number: str = Field(description="The number the payment has in Redsys's portal.")


class ClaimOut(Schema):
    claimed: bool = Field(description="Whether this ask took it: nobody else is asking Redsys for it.")
    order_number: str = Field("", description="The payment's order at Redsys.")
    amount: int = Field(0, description="What is asked back, in cents.", json_schema_extra={"money": True})
    merchant_code: str = Field("", description="The merchant the payment was made at.")
    terminal: str = Field("", description="Its terminal.")
    environment: str = Field("", description="The Redsys environment the payment was made in.")


class RecordIn(In):
    id: UUID = Field(description="The refund.")
    code: Annotated[str, StringConstraints(max_length=CODE_LENGTH)] = Field(
        description="What Redsys answered (0900, another response or its error code); empty when it did not answer."
    )
    done: bool = Field(description="Whether Redsys made the refund.")


class RecordOut(Schema):
    id: UUID = Field(description="The refund.")
    status: RefundStatus = Field(description="How it is now. " + D_REFUND_STATUS)


class SettledOut(Schema):
    id: UUID = Field(description="The refund's online payment.", examples=[EXAMPLE_PAYMENT_ID])
    status: PaymentStatus = Field(description="How the payment is now. " + D_PAYMENT_STATUS, examples=["refunded"])


class CountOut(Schema):
    count: int = Field(description="How many refunds of online payments are left to settle.", examples=[1])
