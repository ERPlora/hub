"""Schemas of a manager's approval and of the record (``base.approval.*``)."""

import datetime as dt
from typing import Any, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Schema
from pydantic import Field
from base.who_acted import PersonName, says_platform


# ── People and permissions: a manager's approval ───────────────────────────────────────────────────────────────────


class ApprovalIn(Schema):
    """A manager approves one refused command: their person and PIN, or their badge."""

    operation: str = Field(
        max_length=120, description="The refused operation, by its name.", examples=["sale.sale.complete_over_limit"]
    )
    fingerprint: str = Field(
        pattern=r"^[0-9a-f]{64}$",
        description="The refused request's, from requires_elevation.",
        examples=["9f2c4e6a8b0d1f3e5a7c9b2d4f6e8a0c1b3d5f7e9a2c4b6d8f0e1a3c5b7d9f2e"],
    )
    person: str | None = Field(
        None,
        max_length=64,
        description="The id of who approves, from base.approval.approvers.",
        examples=["0190f3a2-7c1e-7b4d-9a52-3e8f1c6d2b10"],
    )
    pin: str | None = Field(
        None, title=gettext_noop("PIN"), max_length=16, description="Their PIN; with person, instead of a badge.", examples=["4821"]
    )
    badge: str | None = Field(
        None,
        title=gettext_noop("Badge"),
        max_length=128,
        description="Their card's number, as the reader types it; instead of person and PIN.",
        examples=["04A3B2C1D5"],
    )


class ApprovalPassOut(Schema):
    """The pass of one use (header X-Elevation-Token), shown once, and who approved."""

    token: str = Field(
        description="The pass, sent once as the X-Elevation-Token header of the same request.",
        examples=["kq3Z8vR1mX7pL2sT9wY4bN6cD0fG5hJ"],
    )
    approver: str = Field(description="Who approved it, by name.", examples=["Manolo García"])
    expires_in: int = Field(description="Seconds the pass lasts.", examples=[120])


class ApprovalSpendIn(Schema):
    token: str = Field(max_length=128)
    operation: str = Field(max_length=120)
    fingerprint: str = Field(max_length=64)
    figures: dict[str, Any] = Field(
        default_factory=dict, description="The figures of the request its app's sentences name, kept on the record."
    )


class ApprovalSpentOut(Schema):
    spent: bool
    id: str
    approver: str


class ApproversIn(Schema):
    operation: str = Field(
        max_length=120, description="The refused operation, by its name.", examples=["sale.sale.complete_over_limit"]
    )


class ApproverOut(Schema):
    id: str = Field(
        description="The person's id in the hub, to approve with their PIN.",
        examples=["0190f3a2-7c1e-7b4d-9a52-3e8f1c6d2b10"],
    )
    name: str = Field(description="Their name.", examples=["Manolo García"])
    initials: str = Field(description="The initials on their tile.", examples=["MG"])
    pin_length: int = Field(
        description="How many digits this person's PIN has: their pad enters at the last one.", examples=[4]
    )


class ApproversOut(Schema):
    people: list[ApproverOut] = Field(
        description="Who holds the action's permission and has a PIN; nobody for an action no app names."
    )


#: How an action of the record was let through: a manager's PIN or badge, or the role of whoever did it.
Way = Literal["pin", "badge", "role"]


class ApprovalOut(Schema):
    id: UUID = Field(description="The entry's id in the record.")
    at: dt.datetime = Field(description="When it was approved or done, ISO 8601 with its UTC offset.")
    action: str = Field(
        description="The action, in words, with the figures of what was done.",
        examples=["Cobrar la mesa 4 con un descuento del 30 %"],
    )
    operation_label: str = Field(description="What the action is called, without figures: the «Action» filter.")
    operation: str = Field(description="The operation, by its name.", examples=["sale.sale.complete_over_limit"])
    requested_by: str = Field(description="Who did it, or asked to.", examples=["Lucía Fernández"])
    requested_by_platform: bool = says_platform("requested_by")
    approved_by: PersonName = Field(description="Who approved it; empty when whoever did it needed no approval (way role).")
    way: Way = Field(
        description="How it was let through: pin or badge of who approved it, or role when who did it needed no "
        "approval.",
        examples=["pin"],
    )
    used: bool = Field(description="Whether the action was done: an approval given and never used did nothing.")
    used_at: dt.datetime | None = Field(description="When the action was done; null if never.")


class ApprovalActionOut(Schema):
    operation: str = Field(description="The operation, by its name.", examples=["sale.sale.complete_over_limit"])
    label: str = Field(description="What the action is called, without figures.")


class ApprovalListOut(Schema):
    approvals: list[ApprovalOut] = Field(description="The page asked, in the order asked.")
    total: int = Field(description="Actions the search and the filters keep, in every page.")
    actions: list[ApprovalActionOut] = Field(description="Each action of the whole record once: the «Action» filter.")


class ApprovalExportIn(Schema):
    """What Employees › Approvals keeps on screen to export: its search and its filters; none, the whole record."""

    search: str = Field(
        "", max_length=200, description="Words of the action, or of who approved it or who did it.", examples=["Lucía"]
    )
    at_from: dt.date | None = Field(
        None, description="From this day, YYYY-MM-DD in the business's time zone.", examples=["2026-12-01"]
    )
    at_to: dt.date | None = Field(None, description="Up to this day, included.", examples=["2026-12-31"])
    operation: str = Field(
        "",
        max_length=120,
        description="Only this action, by its operation's name.",
        examples=["sale.sale.complete_over_limit"],
    )
    way: Way | None = Field(
        None,
        description="Only those let through with a PIN, with a badge or by the role of who did it.",
        examples=["pin"],
    )
    used: bool | None = Field(
        None, description="Only the actions done (true) or the approvals never used (false).", examples=[True]
    )


#: The columns the record sorts by; the action, said in words, is not one of them.
ApprovalSort = Literal["at", "approved_by", "requested_by", "way", "used"]


class ApprovalListIn(ApprovalExportIn):
    """A page of the record, with the search and the filters of the export."""

    sort: ApprovalSort = Field("at", description="Column to sort by.", examples=["at"])
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.", examples=["desc"])
    limit: int = Field(20, ge=1, le=100, description="How many actions to return (1 to 100).", examples=[20])
    offset: int = Field(0, ge=0, description="How many actions to skip, to read the next pages.", examples=[0])


class ApprovalExportOut(Schema):
    filename: str = Field(description="The file's name, in the person's language.", examples=["aprobaciones.csv"])
    content_type: str = Field(description="The file's type.", examples=["text/csv"])
    rows: int = Field(description="Actions in the file.", examples=[42])
    csv: str = Field(description="The file itself, CSV text with a header row, in the person's language.")

