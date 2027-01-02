"""What closing a session would give before it closes, and what is still open at the close (the shift review)."""

from datetime import datetime
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.cash_register.schemas.fields import DRAWER, SESSION_ID_EXAMPLE, SESSION_NUMBER_EXAMPLE, Cents
from apps.cash_register.schemas.sessions import SessionRefIn
from base.who_acted import says_platform

class ClosingSummaryIn(SessionRefIn):
    closing_balance: Cents | None = Field(
        None,
        description="The counted cash, in cents, as it will be sent to close (required when the settings ask for "
        "the count).",
        examples=[48250],
    )


class ShiftReviewOut(Schema):
    """What is still open when the drawer closes: it warns, it never prevents."""

    open_checks: int = Field(description="Checks still open in Sales.", examples=[2])
    open_check_labels: list[str] = Field(description="Their titles, at most 20.", examples=[["Table 4", "Terrace 2"]])
    unserved: int = Field(
        description="Kitchen tickets not served yet: being cooked or waiting at the pass.", examples=[1]
    )
    unserved_labels: list[str] = Field(description="Their table or number, at most 20.", examples=[["Table 4"]])
    prints: int = Field(description="Prints that did not come out: waiting or failed.", examples=[0])
    print_usages: list[str] = Field(
        description="The printing functions they wait in: receipt, kitchen, bar or label.", examples=[[]]
    )
    incomplete: bool = Field(
        description="One of these could not be read (no permission or a failure): the review may be incomplete.",
        examples=[False],
    )


class ClosingSummaryOut(Schema):
    """What closing a session would give, before it closes: nothing is written."""

    # The card that confirms ``cash_register.session.close`` shows its number, drawer, expected and difference by their
    # titles, the names the Cash register screens give them (the difference's is its model's).

    session_id: UUID = Field(description="The id of the session that would close.", examples=[SESSION_ID_EXAMPLE])
    number: str = Field(
        title=gettext_noop("Session"),
        description="Its number, S-YYMMDD-NNNN: name it to close exactly this one.",
        examples=[SESSION_NUMBER_EXAMPLE],
    )
    register_name: str = Field(title=DRAWER, description="Its drawer's name; empty = no drawer.", examples=["Bar"])
    opened_at: datetime = Field(
        description="When it opened, ISO 8601 with its zone.", examples=["2026-10-14T07:02:11Z"]
    )
    opened_by: str = Field(description="Who opened it.", examples=["Laura"])
    opened_by_platform: bool = says_platform("opened_by")
    opening_balance: int = Field(
        description="Its opening float, in cents.", json_schema_extra={"money": True}, examples=[15000]
    )
    closing_balance: int | None = Field(
        description="The counted cash given, in cents; none = closing without a count.",
        json_schema_extra={"money": True}, examples=[48250],
    )
    expected_balance: int | None = Field(
        title=gettext_noop("Expected in the drawer"),
        description="The cash there should be now, in cents; none when a blind count hides it from the reader.",
        json_schema_extra={"money": True}, examples=[48500],
    )
    difference: int | None = Field(
        description="Counted − expected, in cents (positive = over, negative = short); none without a count or "
        "when the expected is hidden.",
        json_schema_extra={"signed": True, "money": True}, examples=[-250],
    )
    expected_hidden: bool = Field(
        description="A blind count hides the expected (and so the difference) from the reader: never guess them."
    )
    require_closing_balance: bool = Field(description="The settings ask for the count to close.", examples=[True])
    pending: ShiftReviewOut = Field(description="What is still pending at the close (the shift review).")
