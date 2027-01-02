"""Schemas of a sale's refunds: what comes back, on which tender, and how they are found."""

from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.sale.schemas.checkout import FiscalStatus
from apps.sale.schemas.fields import (
    A_METHOD,
    A_SALE_LINE,
    A_TENDER,
    MAX_LINES,
    MAX_PAYMENTS,
    Closed,
    MethodType,
    PositiveCents,
    Quantity,
    Reason,
    SaleStatus,
    _text,
)
from apps.sale.schemas.sales import SaleRefIn
from base.attempt_key import AttemptKey
from base.who_acted import says_platform

#: Example values the API documentation shows: a tender of the sale, one of its lines and a refund attempt's key.
EXAMPLE_TENDER_ID = "0195a3d1-8e2f-7a41-b6c3-7d8e9f0a1b2c"
EXAMPLE_SALE_LINE_ID = "0195a3d1-9a3b-7c52-87d4-8e9f0a1b2c3d"
EXAMPLE_REFUND_KEY = "till-2:refund-0007"

class AllocationIn(Closed):
    payment_id: UUID = Field(
        title=gettext_noop("Payment"),
        description="The tender of the sale the money comes off.",
        json_schema_extra=A_TENDER,
        examples=[EXAMPLE_TENDER_ID],
    )
    amount: PositiveCents = Field(description="What goes back on it, in cents.", examples=[1250])
    to_method_id: UUID | None = Field(
        None, title=gettext_noop("Refund to"),
        description="Another payment method to give it back by; empty = the tender's own.",
        json_schema_extra=A_METHOD,
    )


class RefundLineIn(Closed):
    line_id: UUID = Field(
        title=gettext_noop("Line"),
        description="A line of the sale that comes back.",
        json_schema_extra=A_SALE_LINE,
        examples=[EXAMPLE_SALE_LINE_ID],
    )
    quantity: Quantity | None = Field(
        None, description="How many units come back; empty = all that is left.", examples=[1]
    )


class RefundIn(SaleRefIn):
    reason: Reason = Field(description="Why the money goes back (mandatory).", examples=["The dish came out cold"])
    note: _text(500) = Field("", description="A note of the refund.")
    idempotency_key: AttemptKey | None = Field(
        None, description="The attempt's key: a retry with it never refunds twice.", examples=[EXAMPLE_REFUND_KEY]
    )
    allocations: list[AllocationIn] = Field(
        default_factory=list,
        max_length=MAX_PAYMENTS,
        title=gettext_noop("Refund amount"),
        description="How much goes back on each tender; none = no money (only the session of a voucher).",
        examples=[[{"payment_id": EXAMPLE_TENDER_ID, "amount": 1250}]],
    )
    lines: list[RefundLineIn] = Field(
        default_factory=list,
        max_length=MAX_LINES,
        description="The lines that come back; none = only money. A line paid with a voucher gives its session back.",
        examples=[[{"line_id": EXAMPLE_SALE_LINE_ID, "quantity": 1}]],
    )


class RefundOut(Schema):
    already: bool = Field(description="True: this attempt had already been recorded.")
    refund_id: UUID = Field(description="The refund's id.")
    sale_id: UUID = Field(description="The sale.")
    total: int = Field(description="Refunded in cents.", json_schema_extra={"money": True})
    fully_refunded: bool = Field(
        description="Whether the sale is now refunded in full."
    )
    invoice_status: FiscalStatus = Field(
        description="Its rectifying invoice, issued by Invoicing in the same refund: issued; none (no money "
        "back, nothing to rectify); pending (Invoicing refused now and issues it later); unavailable."
    )
    invoice_number: str = Field(description="The number of its rectifying invoice (RECT-2026-000001).")
    invoice_type: str = Field(description="R5 (of a ticket) or R1 (of an invoice); empty while none.")


class TenderOption(Schema):
    payment_id: UUID = Field(description="The tender.")
    position: int = Field(description="Order taken.")
    method_id: UUID = Field(description="Its method.")
    method_name: str = Field(description="Its method's name.")
    method_type: MethodType = Field(description="Its method's type.")
    charged: int = Field(description="Charged in cents.", json_schema_extra={"money": True})
    refunded: int = Field(description="Already refunded on it, in cents.", json_schema_extra={"money": True})
    remaining: int = Field(description="Still refundable on it, in cents.", json_schema_extra={"money": True})
    refundable: bool = Field(
        description="Whether it can go back through its own method."
    )
    reason: Literal["", "already_refunded", "method_unavailable"] = Field(
        description="Why not, if it cannot."
    )


class LineOption(Schema):
    line_id: UUID = Field(description="The line.")
    name: str = Field(description="Its name.")
    unit: str = Field(description="Its unit.")
    quantity: Decimal = Field(description="Units sold.")
    returned: Decimal = Field(description="Units already back.")
    left: Decimal = Field(description="Units that can still come back.")
    line_total: int = Field(description="What the line charged, in cents.", json_schema_extra={"money": True})
    is_gift: bool = Field(description="A comp.")
    paid_by_voucher: bool = Field(
        description="A voucher session paid it: returning it gives the session back."
    )
    voucher_name: str = Field(description="The voucher that paid it.")


class AlsoReturnedOut(Schema):
    app: str = Field(description="The app that keeps it with the sale (tip: Tips).")
    label: str = Field(description="What it is, in the person's language (a tip).")
    amount: int = Field(description="What goes back, in minor units.", json_schema_extra={"money": True})


class RefundOptionsOut(Schema):
    sale_id: UUID = Field(description="The sale.")
    number: str = Field(description="Its number.")
    status: SaleStatus = Field(description="Its status.")
    currency: str = Field(description="ISO 4217 currency it was charged in: what goes back goes in it.")
    currency_decimals: int = Field(description="The decimals of its currency as the server counts them (0 in JPY).")
    total: int = Field(description="Its total, in minor units.", json_schema_extra={"money": True})
    refunded_total: int = Field(description="Refunded so far, in minor units.", json_schema_extra={"money": True})
    refundable_total: int = Field(description="Still refundable, in minor units.", json_schema_extra={"money": True})
    tenders: list[TenderOption] = Field(description="One row per tender, always.")
    lines: list[LineOption] = Field(description="Its lines and what is left of each.")
    also_returned: list[AlsoReturnedOut] = Field(
        description="What goes back to the customer besides the sale's money when a refund leaves nothing to refund "
        "(its tip, voided by itself then); a refund of only a part leaves it."
    )


class RefundRow(Schema):
    id: UUID = Field(description="The refund's id.")
    sale_id: UUID = Field(description="The sale.")
    total: int = Field(description="Refunded in cents.", json_schema_extra={"money": True})
    reason: str = Field(description="Why.")
    note: str = Field(description="Note.")
    created_at: datetime = Field(description="When.")
    created_by: str = Field(description="Who.")
    by_platform: bool = says_platform("created_by")
    invoice_status: FiscalStatus = Field(
        description="Its rectifying invoice: issued, pending (waits: «Issue now»), unavailable or none."
    )
    invoice_number: str = Field(description="The number of its rectifying invoice; empty while it has none.")
    invoice_type: str = Field(description="R5 (of a ticket) or R1 (of an invoice); empty while none.")


class RefundListOut(Schema):
    rows: list[RefundRow] = Field(description="The sale's refunds, newest first.")


class RefundRefIn(Closed):
    refund_id: UUID = Field(description="The refund's id.")


class RefundDetailOut(RefundRow):
    sale_number: str = Field(description="The number of the sale it gives back.")
    currency: str = Field(description="ISO 4217 currency of the sale: what went back went in it.")


class RefundByKeyIn(Closed):
    idempotency_key: AttemptKey = Field(description="The refund attempt's key.", examples=[EXAMPLE_REFUND_KEY])


class RefundByKeyOut(Schema):
    found: bool = Field(description="Whether a refund was recorded with that key.")
    refund: RefundRow | None = Field(description="That refund.")
