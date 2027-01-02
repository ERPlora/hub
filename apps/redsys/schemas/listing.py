"""The online payments as the staff reads and decides them: the list with its search and its pages, one payment with
what was paid, its sale and its refunds, and what a person's decision leaves."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.redsys.models import Refund
from apps.redsys.schemas.payments import (
    CENTS,
    D_PAYMENT_STATUS,
    D_STARTED_AT,
    EXAMPLE_PAYMENT_ID,
    CheckLineOut,
    In,
    PaymentStatus,
)
from apps.redsys.schemas.settings import EnvironmentCode
from base.schemas.assistant import names
from base.who_acted import says_platform

A_PAYMENT = names("redsys.payment.get", name=("title", "order_number"))
RefundReason = Literal[*Refund.Reason.values]
RefundStatus = Literal[*Refund.Status.values]
D_REFUND_REASON = (
    "`rejected`: Redsys authorised the payment but Sales could not charge the check, so all of it goes back; "
    "`refunded`: the sale was refunded in Sales by «Online payment»; `voided`: the sale was voided in Sales."
)
D_REFUND_STATUS = (
    "`pending`: to ask Redsys for; `sending`: Redsys is being asked; `done`: Redsys gave it back, or a person marked "
    "it returned; `failed`: Redsys refused it or did not answer, and a person settles it."
)
EXAMPLE_REFUND_ID = "0193f3b8-2d47-7e05-b1a6-8c3f5e9d0a27"


class PaymentListIn(In):
    search: str | None = Field(
        None, max_length=100, description="Words of the check's title or of the order number.", examples=["mesa 4"]
    )
    status: PaymentStatus | None = Field(
        None, description="Only the payments in this status. " + D_PAYMENT_STATUS, examples=["unconfirmed"]
    )
    limit: int = Field(50, ge=1, le=100, description="How many payments to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many payments to skip, to read the next pages.")
    sort: Literal["created_at", "title", "amount", "order_number", "status"] = Field(
        "created_at", description="Column to sort by.", examples=["amount"]
    )
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.", examples=["desc"])


class PaymentRefIn(In):
    id: UUID = Field(
        title=gettext_noop("Card payment"),
        description="The online payment, as redsys.payment.list gives it.",
        json_schema_extra=A_PAYMENT,
        examples=[EXAMPLE_PAYMENT_ID],
    )


class PaymentFields(Schema):
    id: UUID = Field(description="The online payment.")
    created_at: datetime = Field(description=D_STARTED_AT)
    title: str = Field(description="The check's title in Sales, «Mesa 4».")
    amount: int = Field(description=f"What the customer paid, {CENTS}.", json_schema_extra={"money": True})
    refunded: int = Field(
        description=f"What Redsys has given back of it, {CENTS}.", json_schema_extra={"money": True}
    )
    order_number: str = Field(
        description="The number the payment has in Redsys's portal: the year, the month and a counter, 12 digits."
    )
    status: PaymentStatus = Field(description=D_PAYMENT_STATUS)
    receipt_pending: bool = Field(description="Whether its receipt is left to print.")


class PaymentRowOut(PaymentFields):
    sale_id: UUID | None = Field(description="The sale in Sales that charged it; none before it is charged.")
    receipt: Literal["pending", "printed"] | None = Field(
        description="Its receipt: left to print or printed; none before it is charged."
    )


class PaymentPage(Schema):
    rows: list[PaymentRowOut] = Field(description="The payments of this page, newest first.")
    total: int = Field(description="How many payments there are, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The payments skipped before this page.")


class PaymentSaleOut(Schema):
    id: UUID = Field(description="The sale in Sales.")
    number: str = Field(description="Its number.")
    opens: bool = Field(description="Whether Sales lets the caller open it: everyone's sales, or one of theirs.")


class PaymentRefundOut(Schema):
    id: UUID = Field(description="The refund.")
    amount: int = Field(description=f"What it gives back, {CENTS}.", json_schema_extra={"money": True})
    reason: RefundReason = Field(description="Why the money goes back. " + D_REFUND_REASON)
    status: RefundStatus = Field(description=D_REFUND_STATUS)
    response_code: str = Field(
        description="What Redsys answered: 0900 when it gave the money back, another response or an error such as "
        "SIS0057; empty when it did not answer."
    )
    created_at: datetime = Field(description="When it was asked for: ISO 8601, in UTC.")
    resolved_by: str = Field(description="Who settled it by hand; empty: nobody.")
    resolved_by_platform: bool = says_platform("resolved_by", unsigned=False)
    resolved_at: datetime | None = Field(description="When it was settled by hand: ISO 8601, in UTC; none before.")


class PaymentOut(PaymentFields):
    lines: list[CheckLineOut] = Field(description="What the customer paid, line by line, before the check's discount.")
    discount: int = Field(
        description=f"What the check's discount took off the lines, {CENTS}.", json_schema_extra={"money": True}
    )
    authorization_code: str = Field(description="The bank's authorisation code; empty without one.")
    environment: EnvironmentCode = Field(description="Redsys's environment it was made in: test or live.")
    sale: PaymentSaleOut | None = Field(description="The sale that charged it.")
    refunds: list[PaymentRefundOut] = Field(description="The money of it to give back, newest first.")
    decided_by: str = Field(description="Who decided it by hand; empty: nobody.")
    decided_by_platform: bool = says_platform("decided_by", unsigned=False)
    decided_at: datetime | None = Field(description="When it was decided by hand: ISO 8601, in UTC; none before.")


class ToPrintOut(Schema):
    count: int = Field(description="How many receipts of online payments are left to print.", examples=[2])


class DecidedOut(Schema):
    id: UUID = Field(description="The online payment.", examples=[EXAMPLE_PAYMENT_ID])
    status: PaymentStatus = Field(description="How it is now. " + D_PAYMENT_STATUS, examples=["paid"])
