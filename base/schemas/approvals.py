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

    operation: str = Field(max_length=120)
    fingerprint: str = Field(pattern=r"^[0-9a-f]{64}$", description="The refused request's, from requires_elevation.")
    person: str | None = Field(None, max_length=64, description="The id of who approves, from base.approval.approvers.")
    pin: str | None = Field(None, title=gettext_noop("PIN"), max_length=16)
    badge: str | None = Field(None, title=gettext_noop("Badge"), max_length=128)


class ApprovalPassOut(Schema):
    """The pass of one use (header X-Elevation-Token), shown once, and who approved."""

    token: str
    approver: str
    expires_in: int = Field(description="Seconds the pass lasts.")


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
    operation: str = Field(max_length=120)


class ApproverOut(Schema):
    id: str = Field(description="The person's id in the hub, to approve with their PIN.")
    name: str
    initials: str
    pin_length: int = Field(description="How many digits this person's PIN has: their pad enters at the last one.")


class ApproversOut(Schema):
    people: list[ApproverOut]


#: How an action of the record was let through: a manager's PIN or badge, or the role of whoever did it.
Way = Literal["pin", "badge", "role"]


class ApprovalOut(Schema):
    id: UUID
    at: dt.datetime
    action: str = Field(description="The action, in words, with the figures of what was done.")
    operation_label: str = Field(description="What the action is called, without figures: the «Action» filter.")
    operation: str
    requested_by: str = Field(description="Who did it, or asked to.")
    requested_by_platform: bool = says_platform("requested_by")
    approved_by: PersonName = Field(description="Who approved it; empty when whoever did it needed no approval (way role).")
    way: Way
    used: bool = Field(description="Whether the action was done: an approval given and never used did nothing.")
    used_at: dt.datetime | None


class ApprovalActionOut(Schema):
    operation: str
    label: str = Field(description="What the action is called, without figures.")


class ApprovalListOut(Schema):
    approvals: list[ApprovalOut]
    total: int = Field(description="Actions the search and the filters keep, in every page.")
    actions: list[ApprovalActionOut] = Field(description="Each action of the whole record once: the «Action» filter.")


class ApprovalExportIn(Schema):
    """What Employees › Approvals keeps on screen to export: its search and its filters; none, the whole record."""

    search: str = Field("", max_length=200, description="Words of the action, or of who approved it or who did it.")
    at_from: dt.date | None = Field(None, description="From this day, in the business's time zone.")
    at_to: dt.date | None = Field(None, description="Up to this day, included.")
    operation: str = Field("", max_length=120, description="Only this action.")
    way: Way | None = Field(None, description="Only those let through with a PIN, with a badge or by the role of who did it.")
    used: bool | None = Field(None, description="Only the actions done (true) or the approvals never used (false).")


#: The columns the record sorts by; the action, said in words, is not one of them.
ApprovalSort = Literal["at", "approved_by", "requested_by", "way", "used"]


class ApprovalListIn(ApprovalExportIn):
    """A page of the record, with the search and the filters of the export."""

    sort: ApprovalSort = Field("at", description="Column to sort by.")
    dir: Literal["asc", "desc"] = Field("desc", description="Sort direction.")
    limit: int = Field(20, ge=1, le=100, description="How many actions to return (1 to 100).")
    offset: int = Field(0, ge=0, description="How many actions to skip, to read the next pages.")


class ApprovalExportOut(Schema):
    filename: str
    content_type: str
    rows: int
    csv: str

