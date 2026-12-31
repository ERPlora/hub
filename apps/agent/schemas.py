"""Schemas of the agent's operations."""

from datetime import datetime
from typing import Literal

from ninja import Schema
from pydantic import Field

from base.schemas.assistant import names


class AssignmentListIn(Schema):
    """No input: the apps of the business of the request."""


class AssignmentRefIn(Schema):
    app: str = Field(
        min_length=1,
        max_length=64,
        description="The app, by its id: «whatsapp_inbox».",
        json_schema_extra=names("base.app.get", by="app"),
    )


class AssignmentOut(Schema):
    app: str = Field(description="The app's id.")
    name: str = Field(description="The app's name, in the reader's language.")
    icon: str
    work: str = Field(description="What the agent does in this app, in one sentence.")
    active: bool = Field(description="Whether the business has the app turned on: only then is the agent assigned to it.")
    assigned: bool = Field(description="Whether the agent is assigned to the app.")


class AssignmentListOut(Schema):
    rows: list[AssignmentOut]


class ProhibitionListIn(Schema):
    """No input: the list is the platform's, the same for every business."""


class ProhibitionOut(Schema):
    title: str
    reason: str = Field(description="Why the agent never does it.")


class ProhibitionGroupOut(Schema):
    key: str
    title: str
    entries: list[ProhibitionOut]


class ProhibitionListOut(Schema):
    groups: list[ProhibitionGroupOut]


class AgentPlanIn(Schema):
    """No input: the plan of the business of the request."""


class AgentPlanOut(Schema):
    included: bool = Field(description="Whether this business has the agent.")
    replies_per_month: int | None = Field(
        description="The agent's replies a month the plan includes; none when the business has no plan and its figure is "
        "erplora.com's."
    )
    missing: Literal["plan", "demo"] | None = Field(
        description="Why there is no agent: the plan does not include it, or the business is a demo."
    )


class AgentUsageIn(Schema):
    """No input: the month of the business of the request."""


class AgentUsageOut(Schema):
    used: int = Field(description="The agent's replies used this month, as erplora.com counts them; a deep one counts two.")
    limit: int = Field(description="The agent's replies the business has a month.")
    resets_at: datetime | None = Field(description="When they come back.")
