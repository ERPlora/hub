"""The sessions of the drawer: naming one, their list and detail, the open one, opening and closing one, the daily
auto-close and the X or Z report."""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from apps.cash_register.schemas.app_lines import AppLine
from apps.cash_register.schemas.fields import (
    A_ANY_SESSION_SAID,
    A_DRAWER,
    A_DRAWER_TO_OPEN_SAID,
    A_SESSION,
    A_SESSION_SAID,
    DRAWER,
    DRAWER_ID_EXAMPLE,
    SAY_WHICH_SESSION,
    SESSION_ID_EXAMPLE,
    SESSION_NUMBER_EXAMPLE,
    Cents,
    Closed,
    Name,
    Notes,
    Page,
    PageIn,
    SessionNumber,
    SessionStatus,
    SignedCents,
    SortDir,
)
from base.sensitive import COSTS
from base.who_acted import says_platform

class SessionRefIn(Closed):
    """Names a session; none = the open one."""

    session_id: UUID | None = Field(
        None, description="The session's id; empty = the open one.", json_schema_extra=A_SESSION,
        examples=[SESSION_ID_EXAMPLE],
    )
    session: SessionNumber | None = Field(
        None, description="Its number, e.g. S-261014-0001; empty = the open one.", json_schema_extra=A_SESSION_SAID,
        examples=[SESSION_NUMBER_EXAMPLE],
    )


class SessionGetIn(Closed):
    session_id: UUID | None = Field(
        None, description="The session's id.", json_schema_extra=A_SESSION, examples=[SESSION_ID_EXAMPLE]
    )
    session: SessionNumber | None = Field(
        None, description="Its number, e.g. S-261014-0001, when the id is not known.",
        json_schema_extra=A_ANY_SESSION_SAID, examples=[SESSION_NUMBER_EXAMPLE],
    )

    @model_validator(mode="after")
    def _named(self):
        if self.session_id is None and self.session is None:
            raise ValueError(str(SAY_WHICH_SESSION))
        return self


class SessionListIn(PageIn):
    search: str | None = Field(
        None, max_length=24, description="Part of the session number.", examples=["261014"]
    )
    number: SessionNumber | None = Field(
        None, description="Exactly this session number.", examples=[SESSION_NUMBER_EXAMPLE]
    )
    status: SessionStatus | None = Field(
        None, description="Only open sessions (the shift running now) or closed ones.", examples=["closed"]
    )
    register_id: UUID | None = Field(
        None, description="Only the sessions of this drawer, by its id.", examples=[DRAWER_ID_EXAMPLE]
    )
    opened_from: date | None = Field(
        None, description="Opened on this business day or later, YYYY-MM-DD.", examples=["2026-10-01"]
    )
    opened_to: date | None = Field(
        None, description="Opened on this business day or earlier, YYYY-MM-DD.", examples=["2026-10-31"]
    )
    opening_min: Cents | None = Field(
        None, description="Opening float at least, in cents.", examples=[10000]
    )
    opening_max: Cents | None = Field(
        None, description="Opening float at most, in cents.", examples=[20000]
    )
    expected_min: SignedCents | None = Field(
        None, description="Expected cash at least, in cents (closed sessions).", examples=[30000]
    )
    expected_max: SignedCents | None = Field(
        None, description="Expected cash at most, in cents (closed sessions).", examples=[90000]
    )
    counted_min: Cents | None = Field(
        None, description="Counted cash at least, in cents.", examples=[30000]
    )
    counted_max: Cents | None = Field(
        None, description="Counted cash at most, in cents.", examples=[90000]
    )
    difference_min: SignedCents | None = Field(
        None, description="Difference at least, in cents (negative = short).", examples=[-5000]
    )
    difference_max: SignedCents | None = Field(
        None, description="Difference at most, in cents (negative = short): -1 lists the sessions that came out short.",
        examples=[-1],
    )
    sort: Literal[
        "opened_at",
        "number",
        "status",
        "opening_balance",
        "expected_balance",
        "closing_balance",
        "difference",
        "closed_at",
    ] = Field("opened_at", description="Column to sort by.", examples=["closed_at"])
    dir: SortDir = Field(
        "desc", description="Sort direction: desc (newest or largest first) or asc.", examples=["desc"]
    )


class SessionRow(Schema):
    id: UUID = Field(description="The session's id.", examples=[SESSION_ID_EXAMPLE])
    number: str = Field(description="Its number, S-YYMMDD-NNNN.", examples=[SESSION_NUMBER_EXAMPLE])
    business_day: date = Field(description="The business day it opened on, YYYY-MM-DD.", examples=["2026-10-14"])
    status: SessionStatus = Field(description="open (the shift running now) or closed.", examples=["closed"])
    register_id: UUID | None = Field(description="Its drawer's id; empty = no drawer.", examples=[DRAWER_ID_EXAMPLE])
    register_name: str = Field(description="Its drawer's name; empty = no drawer.", examples=["Bar"])
    opened_at: datetime = Field(
        description="When it opened, ISO 8601 with its zone.", examples=["2026-10-14T07:02:11Z"]
    )
    opened_by: str = Field(description="Who opened it.", examples=["Laura"])
    opened_by_platform: bool = says_platform("opened_by")
    opening_balance: int = Field(
        description="Opening float, in cents.", json_schema_extra={"money": True}, examples=[15000]
    )
    closed_at: datetime | None = Field(
        description="When it closed, ISO 8601 with its zone; empty while open.", examples=["2026-10-14T23:41:05Z"]
    )
    closed_by: str = Field(description="Who closed it; empty = closed by itself.", examples=["Laura"])
    closed_by_platform: bool = says_platform("closed_by", unsigned=False)
    closing_balance: int | None = Field(
        description="Counted cash, in cents; empty while open or closed without a count.",
        json_schema_extra={"money": True}, examples=[48250],
    )
    expected_balance: int | None = Field(
        description="Expected cash in cents: live while open (empty when a blind count hides it), frozen once closed.",
        json_schema_extra={"money": True}, examples=[48500],
    )
    difference: int | None = Field(
        description="Counted − expected, in cents (negative = short).", json_schema_extra={"money": True},
        examples=[-250],
    )
    auto_closed: bool = Field(description="It closed by itself at the cut-off.", examples=[False])
    expected_hidden: bool = Field(
        description="A blind count hides its expected cash from the reader.", examples=[False]
    )
    auto_close_due: bool = Field(
        description="Still open past the daily cut-off: opening a new session closes it first.", examples=[False]
    )


SessionPage = Page[SessionRow]


class SessionSummary(Schema):
    movement_count: int = Field(description="Lines of the session.", examples=[64])
    opening_balance: int = Field(
        description="Opening float, in cents.", json_schema_extra={"money": True}, examples=[15000]
    )
    total_sales: int | None = Field(
        description="Sales of every payment method, in cents, as charged with taxes included (empty when hidden).",
        json_schema_extra={"money": True}, examples=[126480],
    )
    cash_sales: int | None = Field(description="Sales in cash, in cents (empty when hidden).", json_schema_extra={"money": True})
    card_sales: int | None = Field(description="Sales by card, in cents (empty when hidden).", json_schema_extra={"money": True})
    other_sales: int | None = Field(
        description="Sales by transfer or other methods, in cents (empty when hidden).", json_schema_extra={"money": True}
    )
    total_refunds: int | None = Field(
        description="Refunds and voids, every method, in cents (empty when hidden).",
        json_schema_extra={"money": True},
    )
    total_cash_in: int | None = Field(
        description="Money brought in by hand, in cents (empty when hidden).",
        json_schema_extra={"money": True},
    )
    total_cash_out: int | None = Field(
        description="Money taken out by hand, in cents (empty when hidden).",
        json_schema_extra={"money": True},
    )
    total_gifts: int | None = Field(
        description="Comps of the shift at cost, in cents, not cash (empty when hidden or without the costs).",
        json_schema_extra={"money": True, **COSTS})
    app_lines: list[AppLine] | None = Field(description="What other apps recorded (tips), apart from cash in and out: by app, "
        "what came in by payment method and what was paid out; only cash counts for the expected (empty when hidden).")
    expected_cash: int | None = Field(
        description="Expected cash, in cents (empty when hidden).", json_schema_extra={"money": True}, examples=[48500]
    )
    counted: int | None = Field(
        description="Counted cash, in cents (closed sessions).",
        json_schema_extra={"money": True}, examples=[48250],
    )
    difference: int | None = Field(
        description="Counted − expected, in cents (closed sessions; negative = short).",
        json_schema_extra={"money": True}, examples=[-250],
    )


class SessionOut(SessionRow):
    opening_notes: str = Field(description="Notes written when opening.", examples=["Float from the safe"])
    closing_notes: str = Field(description="Notes written when closing.", examples=["2.50 short, change given twice"])
    summary: SessionSummary = Field(description="The figures of the session.")


class CurrentOut(Schema):
    required: bool = Field(
        description="The cash register is on: cash should only be charged with a session open.", examples=[True]
    )
    session: SessionRow | None = Field(
        description="The open session; empty = the drawer is closed."
    )
    auto_close_at: datetime | None = Field(
        description="The cut-off the open session should have closed at, ISO 8601 with its zone; empty = not due.",
        examples=["2026-10-15T02:00:00Z"],
    )
    unassigned_count: int = Field(
        description="Sale lines that fell in no shift: with the drawer closed, after a forgotten shift's cut-off, or "
        "confirmed while the last one was closing.",
        examples=[0],
    )
    unassigned_cash: int = Field(
        description="Their cash, in cents (what they put in or took out).", json_schema_extra={"money": True},
        examples=[0],
    )


class SessionOpenIn(Closed):
    register_id: UUID | None = Field(
        None, description="The drawer's id.", json_schema_extra=A_DRAWER, examples=[DRAWER_ID_EXAMPLE]
    )
    register_name: Name | None = Field(
        None,
        title=DRAWER,
        description="The drawer's name; with a single active drawer it is chosen alone.",
        json_schema_extra=A_DRAWER_TO_OPEN_SAID,
        examples=["Bar"],
    )
    opening_balance: Cents | None = Field(
        None, description="The cash in the drawer at the start, in cents; empty = 0.", examples=[15000]
    )
    opening_notes: Notes = Field("", description="Notes of the opening.", examples=["Float from the safe"])


class SessionCloseIn(SessionRefIn):
    # The titles name each datum on the assistant's card, as the screen's «Close session» does.
    closing_balance: Cents | None = Field(
        None,
        title=gettext_noop("Counted cash"),
        description="The counted cash, in cents (required when the settings ask for the count).",
        examples=[48250],
    )
    closing_notes: Notes = Field(
        "", title=gettext_noop("Closing notes"), description="Notes of the closing.",
        examples=["2.50 short, change given twice"],
    )


class AutoCloseOut(Schema):
    closed: list[SessionRow] = Field(
        description="The sessions closed now (none = nothing was due)."
    )


class SessionPrintOut(Schema):
    report: Literal["x", "z"] = Field(
        description="Which report: x (partial, the session is open) or z (the closing, the session is closed).",
        examples=["z"],
    )
    job_id: UUID = Field(
        description="Its job in the receipt printer's queue.", examples=["0193f5c8-2d4e-7f10-b2a3-4c5d6e7f8091"]
    )
    printer: str | None = Field(
        description="The printer that will print it; none = the first device with a receipt printer.",
        examples=["Bar receipt printer"],
    )
    waits_for_device: bool = Field(
        description="True: queued, but nothing has come out yet, as no device that prints it is on now (none is set "
        "up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints "
        "once one is.",
        examples=[False],
    )
