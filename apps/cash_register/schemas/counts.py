"""The counts of the drawer: the notes and coins counted, a session's counts and a new one, and what a count must
bring: some note or coin counted, or a total typed by hand (zero too)."""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _, gettext_noop
from ninja import Field, Schema
from pydantic import model_validator

from apps.cash_register.schemas.fields import (
    SAY_WHICH_SESSION,
    SESSION_ID_EXAMPLE,
    SESSION_NUMBER_EXAMPLE,
    Cents,
    Closed,
    CountType,
    FaceValue,
    Page,
    PageIn,
    Pieces,
    SessionNumber,
    SortDir,
    _text,
)
from apps.cash_register.schemas.sessions import SessionRefIn
from base.attempt_key import AttemptIn
from base.who_acted import says_platform

COUNT_SOMETHING = _("Count the drawer: give its notes and coins or its total.")


def counts_something(denominations, total: int | None) -> bool:
    """Whether a count's ``denominations`` (bills and coins, face value → pieces) or its ``total`` count anything."""
    if total is not None:
        return True
    if denominations is None:
        return False
    return any(pieces > 0 for kind in (denominations.bills, denominations.coins) for pieces in kind.values())


class Denominations(Closed):
    bills: dict[FaceValue, Pieces] = Field(title=gettext_noop("Banknotes"),
        default_factory=dict,
        description="Notes: face value in major units («50») → how many.",
        examples=[{"50": 4, "20": 9, "10": 6, "5": 6}],
    )
    coins: dict[FaceValue, Pieces] = Field(title=gettext_noop("Coins"),
        default_factory=dict,
        description="Coins: face value in major units («0.50») → how many.",
        examples=[{"2": 4, "1": 3, "0.50": 3}],
    )


class CountListIn(PageIn):
    session_id: UUID | None = Field(None, description="The session's id.", examples=[SESSION_ID_EXAMPLE])
    session: SessionNumber | None = Field(
        None, description="The session's number, when the id is not known.", examples=[SESSION_NUMBER_EXAMPLE]
    )
    sort: Literal["counted_at", "total", "type"] = Field(
        "counted_at", description="Column to sort by.", examples=["counted_at"]
    )
    dir: SortDir = Field(
        "desc", description="Sort direction: desc (newest or largest first) or asc.", examples=["desc"]
    )

    @model_validator(mode="after")
    def _named(self):
        if self.session_id is None and self.session is None:
            raise ValueError(str(SAY_WHICH_SESSION))
        return self


class CountOut(Schema):
    id: UUID = Field(description="The count's id.", examples=["0193f5a7-3e4f-7a5b-8c6d-7e8f9a0b1c2d"])
    session_id: UUID = Field(description="Its session's id.", examples=[SESSION_ID_EXAMPLE])
    type: CountType = Field(
        description="opening (checking the float) or closing (end of the shift).", examples=["closing"]
    )
    total: int = Field(
        description="Total counted, in cents.", json_schema_extra={"money": True}, examples=[48250]
    )
    denominations: dict[Literal["bills", "coins"], dict[str, int]] = Field(
        description="The notes and coins counted: bills and coins, face value in major units → how many; empty when "
        "only a total was given.",
        examples=[{"bills": {"50": 4, "20": 9, "10": 6, "5": 6}, "coins": {"2": 4, "1": 3, "0.50": 3}}],
    )
    notes: str = Field(description="Notes of the count.", examples=[""])
    counted_at: datetime = Field(
        description="When it was counted, ISO 8601 with its zone.", examples=["2026-10-14T23:35:10Z"]
    )
    counted_by: str = Field(description="Who counted.", examples=["Laura"])
    by_platform: bool = says_platform("counted_by")


CountPage = Page[CountOut]


class CountAddIn(AttemptIn, SessionRefIn):
    type: CountType = Field(
        "closing",
        description="closing (end of the shift) or opening (check the float).",
        examples=["closing"],
    )
    denominations: Denominations | None = Field(
        None, description="The notes and coins counted; the server adds them up."
    )
    total: Cents | None = Field(
        None,
        description="The total counted, in cents, when not counted by notes and coins; it prevails.",
        examples=[48250],
    )
    notes: _text(500) = Field("", description="Notes of the count.", examples=["Counted with the manager"])

    @model_validator(mode="after")
    def _counted(self):
        if not counts_something(self.denominations, self.total):
            raise ValueError(str(COUNT_SOMETHING))
        return self
