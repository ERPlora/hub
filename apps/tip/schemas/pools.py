"""Schemas of an approved day of the split (TIP-F11) and of paying the team (TIP-F12). Money travels in whole cents."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from ninja import Field, Schema

from apps.sale.schemas.fields import Closed, PositiveCents
from apps.tip.schemas import A_MEMBER, T_FOR
from base.attempt_key import AttemptIn
from base.who_acted import says_platform

MONEY = {"money": True}

Way = Literal["cash", "other"]


class PoolDayIn(Closed):
    day: date = Field(description="The business day, from 00:00 to 24:00 in the business's time.")


class PoolShareOut(Schema):
    member_id: UUID
    member_name: str
    role_name: str = Field(description="Their role in Staff now; empty: none.")
    worked_seconds: int | None = Field(description="Seconds clocked that day; empty: no working day that day.")
    tips: int = Field(description="Their own tips of the day, in cents.", json_schema_extra=MONEY)
    declared: int = Field(description="The cash tips they declared that day, in cents.", json_schema_extra=MONEY)
    gives: int = Field(description="What they give (tip-outs and into the pool), in cents.", json_schema_extra=MONEY)
    receives: int = Field(description="What they receive (tip-outs and from the pool), in cents.", json_schema_extra=MONEY)
    total: int = Field(description="What is left to them after the split, in cents.", json_schema_extra=MONEY)


class PoolOut(Schema):
    id: UUID | None = Field(description="The approved day's id; empty: not approved.")
    day: date
    settled: bool = Field(description="Approved: each one's share is fixed.")
    settled_at: datetime | None = Field(description="When it was approved.")
    settled_by: str = Field(description="Who approved it, by the name a colleague reads.")
    settled_by_platform: bool = says_platform("settled_by", unsigned=False)
    paid: bool = Field(
        description="true: tips of that day are paid out already, so it cannot be reopened (someone of it was paid "
        "since it was approved) or approved (it is up to the last payout made without split rules)."
    )
    rows: list[PoolShareOut] = Field(description="Each person's fixed share, by name; none when not approved.")
    tips: int = Field(description="All the day's active tips when approved, in cents.", json_schema_extra=MONEY)
    declared: int = Field(description="All the cash declared that day, in cents.", json_schema_extra=MONEY)
    unassigned: int = Field(description="The pool's tips no rule took, in cents.", json_schema_extra=MONEY)


class PayoutIn(AttemptIn, Closed):
    member_id: UUID = Field(title=T_FOR, description="Who is paid.", json_schema_extra=A_MEMBER)
    amount: PositiveCents | None = Field(None, description="How much, in cents; empty: all that is pending.")
    way: Way = Field("cash", description="cash: out of the open drawer; other: a bank transfer, the payroll…")


class PayoutOut(Schema):
    id: UUID
    member_id: UUID
    member_name: str
    amount: int = Field(description="Paid, in cents.", json_schema_extra=MONEY)
    way: Way
    session_id: UUID | None = Field(description="The cash session it left; empty: paid another way.")
    pending: int = Field(description="What is still pending for that person after it, in cents.", json_schema_extra=MONEY)
    created_at: datetime
    created_by: str
    by_platform: bool = says_platform("created_by")


class PendingIn(Closed):
    member_id: UUID | None = Field(None, title=T_FOR, description="Only this person.", json_schema_extra=A_MEMBER)


class PendingRowOut(Schema):
    member_id: UUID
    member_name: str
    owed: int = Field(description="Approved for them, less the cash they declared, in cents.", json_schema_extra=MONEY)
    paid: int = Field(description="Already paid to them, in cents.", json_schema_extra=MONEY)
    pending: int = Field(
        description="Still to pay, in cents; negative: they declared more than was left to them.",
        json_schema_extra=MONEY,
    )


class PendingOut(Schema):
    rows: list[PendingRowOut] = Field(description="A line per person with something approved or paid, by name.")
    pending: int = Field(description="What is still to pay to those people, in cents.", json_schema_extra=MONEY)
