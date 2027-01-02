"""Schemas of the assistant's drafts (``flow.draft.*``): what it proposes and how a draft reads."""

import datetime as dt
from typing import Annotated, Any
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AfterValidator

from apps.flow.schemas.fields import (
    A_DRAFT,
    D_ACTED_BY,
    D_MOMENT,
    D_STEPS,
    EG_DRAFT_ID,
    EG_EVENT_TRIGGER,
    EG_FLOW_ID,
    EG_TASK_STEP,
    DraftStatus,
    In,
    Note,
    PageIn,
    Reference,
    STARTS_WITH,
)
from apps.flow.schemas.steps import DraftStep, _steps
from apps.flow.schemas.triggers import Trigger
from base.schemas.assistant import IN_OWN_WORDS
from base.who_acted import says_platform
from base.written_as import WrittenAs


class DraftListIn(PageIn):
    pass


class DraftDefinitionIn(In):
    trigger: Trigger | None = Field(
        None,
        title=STARTS_WITH,
        description="When it starts, by its `kind`; none: only by hand.",
        examples=[EG_EVENT_TRIGGER],
    )
    steps: Annotated[list[DraftStep], AfterValidator(_steps)] = Field(
        min_length=1,
        max_length=8,
        description="One to eight steps of kind command, condition or delay (never a query). "
        + D_STEPS,
        examples=[[EG_TASK_STEP]],
    )


class DraftProposeIn(In):
    name: Reference = Field(
        description="What the owner reads in their list, in their language and words («Call who did not come»).",
        examples=["Thank big sales"],
    )
    definition: DraftDefinitionIn = Field(
        description="The draft: LINEAR, a condition that does not hold ends the run; no branch, loop or else.",
        examples=[{"trigger": EG_EVENT_TRIGGER, "steps": [EG_TASK_STEP]}],
    )
    notes: list[Annotated[Note, Field(json_schema_extra=IN_OWN_WORDS)]] = Field(
        default_factory=list,
        max_length=8,
        description="What you could not work out, one short sentence each, in the owner's language.",
        examples=[["A big sale is taken to be one over 100 €."]],
    )


class DraftRefIn(In):
    id: UUID = Field(
        title=gettext_noop("Draft"), description="The draft's id.", json_schema_extra=A_DRAFT, examples=[EG_DRAFT_ID]
    )


class DraftOut(Schema):
    id: UUID = Field(description="The draft's id.")
    name: str = Field(description="The name proposed for the automation.", examples=["Thank big sales"])
    definition: Annotated[dict[str, Any], WrittenAs(DraftDefinitionIn)] = Field(
        description="The proposed automation: its `trigger` and its `steps`, as an automation writes them.",
        examples=[{"trigger": EG_EVENT_TRIGGER, "steps": [EG_TASK_STEP]}],
    )
    notes: list[str] = Field(description="The doubts noted in it, one sentence each, each datum by its name on the screens.")
    status: DraftStatus = Field(
        description="`pending`: waiting for review; `used`: an automation was created from it; `dismissed`: discarded."
    )
    flow_id: UUID | None = Field(
        description="The automation created from it; empty until it is used.", examples=[EG_FLOW_ID]
    )
    created_at: dt.datetime = Field(description="When it was proposed. " + D_MOMENT)
    created_by: str = Field(description="Who proposed it: " + D_ACTED_BY)
    by_platform: bool = says_platform("created_by")
