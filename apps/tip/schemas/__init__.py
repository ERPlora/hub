"""Input and output schemas of the tips app's operations (OpenAPI, live params, 422 per field)."""

from datetime import date, datetime
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict, StringConstraints, field_validator, model_validator

from apps.sale.schemas.fields import A_METHOD, A_SALE, Cents, Closed, MethodType, Page, PageIn, PositiveCents
from base.attempt_key import AttemptIn
from base.schemas.assistant import names
from base.who_acted import says_platform

#: How many suggestions each payment method offers at the charge.
SUGGESTIONS = 3
#: Which suggestion comes chosen: a closed list, named as Tips › Settings names it («No tip», «Suggestion 1»…).
Chosen = Annotated[int, Field(ge=0, le=SUGGESTIONS, json_schema_extra={"enum": list(range(SUGGESTIONS + 1))})]

SAY_SALE_OR_POOL = _("Say the tip's sale, or that it goes to the pool.")
SAY_METHOD = _("Say the tip's payment method.")
POOL_IN_CASH = _("The pool takes cash: leave the payment method out.")
SAY_WHICH_TIP = _("Say which tip: its id or its sale's number.")
SAY_REASON = _("Write the reason.")
SAME_SUGGESTION = _("That suggestion is already there.")
SAY_PERCENT_OR_AMOUNT = _("Give each suggestion a percentage or an amount, not both.")
NOTHING_TO_CHANGE = _("Say what changes: the amount or the person.")

T_TIP = gettext_noop("Tip")
T_SALE = gettext_noop("Sale")
T_FOR = gettext_noop("For")
T_POOL = gettext_noop("To the pool")
A_MEMBER = names("staff.member.detail", name=("full_name",))
# The card names a tip by its sale's number, as the person does («the tip of 20261114-0007»).
A_TIP = names("tip.tip.get", name=("sale_number",))
# Said by words, the sale and the payment method of a new tip and a tip by its sale's number are read as the write will
# find them, so the card names the one found («Tarjeta» when «card» was said); beside the id the write takes the record
# by, the card neither reads nor shows them.
A_SALE_SAID = names("tip.tip.sale", by="sale", as_said=True, unless=("sale_id",))
A_METHOD_SAID = names("tip.tip.method", by="method", as_said=True, unless=("method_id",))
A_TIP_SAID = {"name_of": "id", **names("tip.tip.find", by="sale", name=("sale_number",), as_said=True, unless=("id",))}

SaleNumber = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=24)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=255)]
Said = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Status = Literal["active", "voided"]


def _a_reason(value: str) -> str:
    if not value:
        raise ValueError(str(SAY_REASON))
    return value


# Settings


class Suggestion(Schema):
    """A percentage of the check's total before discounts, or an amount: one of the two."""

    percent: int | None = Field(None, ge=1, le=100, description="A percentage, 1 to 100.")
    amount: PositiveCents | None = Field(None, description="An amount, in cents.")

    @model_validator(mode="after")
    def _one_of_the_two(self):
        if (self.percent is None) == (self.amount is None):
            raise ValueError(str(SAY_PERCENT_OR_AMOUNT))
        return self


class MethodSuggestionsIn(Closed):
    method_id: UUID = Field(
        title=gettext_noop("Payment method"),
        json_schema_extra=A_METHOD,
        description="The id of an active payment method of Sales.",
    )
    suggestions: list[Suggestion] = Field(
        min_length=SUGGESTIONS, max_length=SUGGESTIONS, description="Its three suggestions, in the order they show."
    )

    @field_validator("suggestions")
    @classmethod
    def _each_once(cls, suggestions: list[Suggestion]) -> list[Suggestion]:
        if len({(s.percent, s.amount) for s in suggestions}) < len(suggestions):
            raise ValueError(str(SAME_SUGGESTION))
        return suggestions


class SettingsPatchIn(Closed):
    """Only what is sent changes; ``null`` leaves a setting as it is."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"enabled": True, "preselected": 1, "allow_custom": True},
                {
                    "methods": [
                        {
                            "method_id": "0193a1c2-7f80-7b92-8c3d-4e5f6a7b8c9d",
                            "suggestions": [{"percent": 5}, {"percent": 10}, {"amount": 200}],
                        },
                    ],
                },
            ],
        }
    )

    enabled: bool | None = Field(None, description="Ask for a tip at the charge.")
    allow_custom: bool | None = Field(None, description="Allow another amount besides the suggestions.")
    preselected: Chosen | None = Field(None, description="Which suggestion comes chosen, 1 to 3; 0: «No tip».")
    methods: list[MethodSuggestionsIn] | None = Field(
        None,
        title=gettext_noop("Suggestions by payment method"),
        description="The suggestions of each payment method sent; the others keep theirs.",
    )


class MethodSuggestionsOut(Schema):
    method_id: UUID = Field(description="Sales' payment method.")
    method_name: str = Field(description="Its name in the reader's language.")
    method_type: MethodType = Field(description="cash, card, transfer or other.")
    suggestions: list[Suggestion] = Field(description="Its three suggestions.")


class SettingsOut(Schema):
    enabled: bool = Field(description="A tip is asked for at the charge.")
    allow_custom: bool = Field(description="Another amount is allowed besides the suggestions.")
    preselected: Chosen = Field(description="Which suggestion comes chosen, 1 to 3; 0: «No tip».", examples=[1])
    methods: list[MethodSuggestionsOut] = Field(description="Every active payment method of Sales, with its suggestions.")


# What the charge proposes


class SuggestionIn(Closed):
    method_id: UUID = Field(
        title=gettext_noop("Payment method"),
        description="The payment method chosen.",
        json_schema_extra=A_METHOD,
        examples=["0193a1c2-7f80-7b92-8c3d-4e5f6a7b8c9d"],
    )
    total: Cents = Field(
        description="The check's total before discounts, in cents: what a percentage is worked out on.", examples=[4250]
    )
    staff_id: UUID | None = Field(
        None,
        title=T_FOR,
        description="Who serves the check; empty: whoever holds the session.",
        json_schema_extra=A_MEMBER,
        examples=["0193a1c2-6e7f-7a81-9b2c-3d4e5f6a7b8c"],
    )


class SuggestedTipOut(Schema):
    percent: int | None = Field(description="The percentage it is; empty when it is a fixed amount.")
    amount: int = Field(description="The tip it comes to, in cents.", json_schema_extra={"money": True})


class SuggestionOut(Schema):
    enabled: bool = Field(description="A tip is asked for at the charge; off, there is nothing to propose.")
    allow_custom: bool = Field(description="Another amount is allowed besides the suggestions.")
    preselected: Chosen = Field(description="Which suggestion comes chosen, 1 to 3; 0: «No tip».")
    suggestions: list[SuggestedTipOut] = Field(description="The payment method's three, in their order; none when off.")
    member_name: str = Field(description="The name of whoever the tip goes to; empty: unassigned, or tips are off.")


# Tips


class TipAddIn(AttemptIn, Closed):
    """A tip of a sale, by its id or its number, with its payment method; or, with ``pool``, cash to the pool."""

    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {"sale": "20261114-0007", "method": "card", "amount": 200},
                {
                    "sale_id": "0193a1c2-5d4e-7f60-8a1b-2c3d4e5f6a7b",
                    "method_id": "0193a1c2-7f80-7b92-8c3d-4e5f6a7b8c9d",
                    "amount": 150,
                    "member_id": "0193a1c2-6e7f-7a81-9b2c-3d4e5f6a7b8c",
                },
                {"pool": True, "amount": 500},
            ],
        }
    )

    sale_id: UUID | None = Field(
        None,
        title=T_SALE,
        json_schema_extra=A_SALE,
        description="The id of the sale in Sales; empty with pool, or when the sale is named by its number.",
    )
    sale: SaleNumber | None = Field(
        None, title=T_SALE, description="The sale's number, when its id is not known.", json_schema_extra=A_SALE_SAID
    )
    pool: bool = Field(False, title=T_POOL, description="Cash to the pool, of no sale nor person (counted from the jar).")
    method_id: UUID | None = Field(None, description="Sales' payment method of the tip.", json_schema_extra=A_METHOD)
    method: Said | None = Field(
        None, description="Its name or its type (cash, card…), when its id is not known.", json_schema_extra=A_METHOD_SAID
    )
    amount: PositiveCents = Field(description="The tip, in cents.")
    member_id: UUID | None = Field(
        None,
        title=T_FOR,
        description="Who it belongs to; empty: whoever served the sale.",
        json_schema_extra=A_MEMBER,
    )

    @model_validator(mode="after")
    def _sale_or_pool(self):
        named = self.sale_id is not None or self.sale is not None
        if named == self.pool:
            raise ValueError(str(SAY_SALE_OR_POOL))
        said_method = self.method_id is not None or self.method is not None
        if self.pool and said_method:
            raise ValueError(str(POOL_IN_CASH))
        if named and not said_method:
            raise ValueError(str(SAY_METHOD))
        return self


class TipRefIn(Closed):
    """A tip, by its id or by its sale's number (the one tip of that sale); the id wins."""

    id: UUID | None = Field(
        None,
        title=T_TIP,
        json_schema_extra=A_TIP,
        description="The tip's id; empty when it is named by its sale's number.",
        examples=["0193a1c2-8091-7ca3-9d4e-5f6a7b8c9d0e"],
    )
    sale: SaleNumber | None = Field(
        None,
        title=T_SALE,
        description="Its sale's number, when its id is not known.",
        json_schema_extra=A_TIP_SAID,
        examples=["20261114-0007"],
    )

    @model_validator(mode="after")
    def _named(self):
        if self.id is None and self.sale is None:
            raise ValueError(str(SAY_WHICH_TIP))
        return self


class TipPatchIn(TipRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"sale": "20261114-0007", "amount": 300, "reason": "It was 3 €, not 2 €"}]}
    )

    amount: PositiveCents | None = Field(None, description="The right amount, in cents.")
    member_id: UUID | None = Field(None, title=T_FOR, description="Who it belongs to.", json_schema_extra=A_MEMBER)
    reason: Reason = Field(title=gettext_noop("Reason"), description="Why it changes.")

    _reason = field_validator("reason")(_a_reason)

    @model_validator(mode="after")
    def _something(self):
        if self.amount is None and self.member_id is None:
            raise ValueError(str(NOTHING_TO_CHANGE))
        return self


class TipVoidIn(TipRefIn):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [{"id": "0193a1c2-8091-7ca3-9d4e-5f6a7b8c9d0e", "reason": "Recorded on the wrong sale"}],
        }
    )

    reason: Reason = Field(title=gettext_noop("Reason"), description="Why it is voided.")

    _reason = field_validator("reason")(_a_reason)


class TipListIn(PageIn):
    search: str | None = Field(
        None, max_length=120, description="A piece of the sale's number or of the person's name.", examples=["Lucía"]
    )
    member_id: UUID | None = Field(None, title=T_FOR, description="Only this person's.", json_schema_extra=A_MEMBER)
    method_type: MethodType | None = Field(None, description="Only those paid that way.", examples=["card"])
    status: Status | None = Field(None, description="active or voided.", examples=["active"])
    date_from: date | None = Field(None, description="From this business day on.", examples=["2026-11-09"])
    date_to: date | None = Field(None, description="Up to this business day.", examples=["2026-11-15"])
    sort: Literal["created_at", "member_name", "amount", "status"] = Field("created_at", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")


class TipOut(Schema):
    id: UUID = Field(description="The tip's id.")
    sale_id: UUID | None = Field(description="Its sale; empty: to the pool.")
    sale_number: str = Field(description="Its sale's number.")
    pool: bool = Field(description="To the pool, of no sale.")
    member_id: UUID | None = Field(description="Who it belongs to; empty: unassigned.")
    member_name: str = Field(description="Their name.")
    method_id: UUID = Field(description="Its payment method.")
    method_name: str = Field(description="Its payment method's name in the reader's language.")
    method_type: MethodType = Field(description="cash, card, transfer or other.")
    amount: int = Field(description="In cents.", json_schema_extra={"money": True})
    status: Status = Field(description="active or voided.")
    shared_out: bool = Field(
        description="It went into the approved split of its day, so it is neither adjusted nor voided until that day is reopened."
    )
    created_at: datetime = Field(description="When it was recorded.")
    created_by: str = Field(description="Who recorded it.")
    created_by_platform: bool = says_platform("created_by")
    adjusted_at: datetime | None = Field(description="When it was last adjusted.")
    adjusted_by: str = Field(description="Who adjusted it.")
    adjusted_by_platform: bool = says_platform("adjusted_by", unsigned=False)
    adjust_reason: str = Field(description="Why.")
    voided_at: datetime | None = Field(description="When it was voided.")
    voided_by: str = Field(description="Who voided it (or its sale).")
    voided_by_platform: bool = says_platform("voided_by", unsigned=False)
    void_reason: str = Field(description="Why.")


TipPage = Page[TipOut]


# The report and my tips

ReportBy = Literal["person", "shift"]


class ReportIn(Closed):
    by: ReportBy = Field(
        "person",
        description="person: a line per person; shift: a line per working day clocked in Time clock.",
        examples=["shift"],
    )
    date_from: date | None = Field(
        None, description="From this business day on; empty: date_to.", examples=["2026-11-09"]
    )
    date_to: date | None = Field(None, description="Up to this business day; empty: today.", examples=["2026-11-15"])


class FiguresOut(Schema):
    card: int = Field(description="By card, in cents.", json_schema_extra={"money": True})
    cash: int = Field(description="In cash, in cents.", json_schema_extra={"money": True})
    other: int = Field(description="Any other way (transfer, Bizum…), in cents.", json_schema_extra={"money": True})
    total: int = Field(description="All of them, in cents.", json_schema_extra={"money": True})
    count: int = Field(description="How many tips.")


class ReportRowOut(FiguresOut):
    member_id: UUID | None = Field(description="Whose; empty: unassigned or to the pool, or outside a working day.")
    member_name: str = Field(description="Their name.")
    shift_id: UUID | None = Field(description="By shift, the working day; empty: outside a clocked working day.")
    clock_in_at: datetime | None = Field(description="When that working day was clocked in.")
    clock_out_at: datetime | None = Field(description="When it was clocked out; empty: still open.")


class ReportOut(Schema):
    by: ReportBy = Field(description="person or shift.")
    date_from: date = Field(description="Its first business day.")
    date_to: date = Field(description="Its last business day.")
    shifts_available: bool = Field(
        description="By shift, false when Time clock's working days cannot be read (the app off): no lines."
    )
    rows: list[ReportRowOut] = Field(description="By person, the unassigned last; by shift, the outside ones last.")
    totals: FiguresOut = Field(description="The period's active tips.")
    voided: FiguresOut = Field(
        description="The voided tips among those recorded in the period, the pool's too: in no line nor in totals."
    )


class MineOut(Schema):
    member_name: str = Field(description="Whose they are: the caller's record of the team.")
    today: date = Field(description="Today's business day.", examples=["2026-11-14"])
    week_from: date = Field(description="The Monday the week starts on.")
    day: FiguresOut = Field(description="Today's.")
    week: FiguresOut = Field(description="From week_from to today.")
    day_voided: FiguresOut = Field(description="Their voided tips among today's: not in day.")
    week_voided: FiguresOut = Field(description="Their voided tips among the week's: not in week.")
    paid: int = Field(
        description="What was already paid to them in tips, in cents.",
        json_schema_extra={"money": True},
        examples=[4500],
    )
    pending: int = Field(
        description="What is still to pay them, in cents; negative: they declared more than was left to them.",
        json_schema_extra={"money": True},
    )


# Reactions to Sales' events


class Payload(Schema):
    """Another app's event payload: what this app reads of it (the rest is ignored)."""

    model_config = ConfigDict(extra="ignore")


class SaleVoidedIn(Payload):
    sale_id: UUID
    reason: str = ""
    voided_by: str = ""


class SaleRefundedIn(Payload):
    sale_id: UUID
    fully_refunded: bool = False
    reason: str = ""
    refunded_by: str = ""


class ReactionOut(Schema):
    changed: int = Field(description="How many tips the reaction voided.")


# What goes back with a sale refunded whole, which Sales asks through the step of the charge


class SaleReturnedIn(Closed):
    sale_id: UUID = Field(description="The sale.")


class SaleReturnedOut(Schema):
    amount: Cents = Field(description="The sale's active tips: what goes back to the customer with it when it is refunded whole.")
    label: str = Field(description="What it is, as the refund window names it.")
