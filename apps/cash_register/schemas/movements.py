"""The lines of a session: their list (or the unassigned ones), one line, and a cash in or out recorded by hand."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from ninja import Field
from pydantic import model_validator

from apps.cash_register.schemas.app_lines import AppMark
from apps.cash_register.schemas.fields import (
    ONE_LIST,
    SESSION_ID_EXAMPLE,
    SESSION_NUMBER_EXAMPLE,
    Cents,
    ManualType,
    MethodType,
    MovementType,
    Page,
    PageIn,
    PositiveCents,
    SessionNumber,
    SortDir,
    _text,
)
from apps.cash_register.schemas.sessions import SessionRefIn
from base.attempt_key import AttemptIn
from base.sensitive import COSTS
from base.who_acted import says_platform

class MovementListIn(PageIn):
    session_id: UUID | None = Field(None, description="The session's id.", examples=[SESSION_ID_EXAMPLE])
    session: SessionNumber | None = Field(
        None, description="The session's number, when the id is not known.", examples=[SESSION_NUMBER_EXAMPLE]
    )
    unassigned: bool = Field(
        False,
        description="Instead of a session: the sale lines that fell in no shift (as session.current counts them).",
        examples=[False],
    )
    search: str | None = Field(
        None, max_length=100, description="Part of the concept, of the document's number or of the sale's.",
        examples=["supplier"],
    )
    type: MovementType | None = Field(
        None, description="Only lines of this type: in or out (by hand), sale, refund or void.", examples=["out"]
    )
    method_type: MethodType | None = Field(
        None, description="Only lines of this payment method type: cash, card, transfer or other.", examples=["cash"]
    )
    amount_min: Cents | None = Field(None, description="Amount at least, in cents.", examples=[1000])
    amount_max: Cents | None = Field(None, description="Amount at most, in cents.", examples=[10000])
    sort: Literal["created_at", "amount", "type", "method_type"] = Field(
        "created_at", description="Column to sort by.", examples=["amount"]
    )
    dir: SortDir = Field(
        "desc", description="Sort direction: desc (newest or largest first) or asc.", examples=["desc"]
    )

    @model_validator(mode="after")
    def _one_list(self):
        named = self.session_id is not None or self.session is not None
        if named == self.unassigned:
            raise ValueError(str(ONE_LIST))
        return self


class MovementRow(AppMark):
    key: str = Field(
        description="Stable key of the line: the movement's id, or its sale line («sale-…», «void-…», «refund-…»).",
        examples=["0193f4d1-6a7b-7c8d-9e0f-1a2b3c4d5e6f"],
    )
    session_id: UUID | None = Field(
        description="Its session's id; empty = it fell in none.", examples=[SESSION_ID_EXAMPLE]
    )
    type: MovementType = Field(
        description="in or out (cash brought in or taken out by hand), sale, refund or void.", examples=["out"]
    )
    amount: int = Field(
        description="Amount in cents, never negative.", json_schema_extra={"money": True}, examples=[3500]
    )
    signed_amount: int = Field(
        description="With its sign: out, refunds and voids are negative.",
        json_schema_extra={"money": True, "signed": True}, examples=[-3500],
    )
    method_type: MethodType = Field(
        description="cash, card, transfer or other: only cash is in the drawer.", examples=["cash"]
    )
    method_name: str = Field(description="The payment method's name as Sales calls it.", examples=["Cash"])
    description: str = Field(description="The concept written by hand.", examples=["Bread supplier paid"])
    sale_id: UUID | None = Field(description="The sale of a sale, void or refund line.", examples=[None])
    sale_number: str = Field(description="That sale's number; empty for a line written by hand.", examples=[""])
    document_number: str = Field(
        description="The number of that sale's ticket or invoice, the one its paper prints; empty while it has none."
    )
    document_type: str = Field(description="That sale's document: ticket or invoice.")
    gift_total: int | None = Field(description="Comps of that sale at cost, in cents (empty without the costs).", json_schema_extra={"money": True, **COSTS})
    created_at: datetime = Field(
        description="When it was recorded, ISO 8601 with its zone.", examples=["2026-10-14T11:20:43Z"]
    )
    created_by: str = Field(description="Who recorded it, or charged the sale.", examples=["Laura"])
    by_platform: bool = says_platform("created_by")


MovementPage = Page[MovementRow]


class MovementAddIn(AttemptIn, SessionRefIn):
    type: ManualType = Field(description="in (cash brought in) or out (cash taken out).", examples=["out"])
    amount: PositiveCents = Field(
        description="How much, in cents, always positive: the type gives the sign.", examples=[3500]
    )
    method_type: MethodType = Field(
        "cash", description="cash by default; card, transfer or other do not count for the drawer.", examples=["cash"]
    )
    description: _text(255) = Field(
        "", description="Why: a supplier paid, change brought in…", examples=["Bread supplier paid"]
    )
    app: _text(32) | None = Field(None, description="Only another app that records its own lines (tip), by its registry "
        "name: they show apart from cash in and out. Empty when a person records it.")
