"""Schemas of the automations (``flow.flow.*``): one named by its id or its name, the list, creating,
changing, switching on and granting one, and how an automation reads."""

import datetime as dt
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, ValidationInfo, field_validator
from pydantic.json_schema import SkipJsonSchema

from apps.flow.models import EVENT_MAX_LENGTH, GALLERY_CARD_MAX_LENGTH
from apps.flow.schemas.fields import (
    A_DRAFT,
    AN_AUTOMATION,
    AN_AUTOMATION_SAID,
    D_ACTED_BY,
    D_FLOW,
    D_FLOW_ID,
    D_MOMENT,
    D_RUN_STATUS,
    D_STEPS,
    D_TRIGGER,
    EG_DRAFT_ID,
    EG_EVENT_TRIGGER,
    EG_FLOW_ID,
    EG_SCHEDULE_TRIGGER,
    EG_TASK_STEP,
    NO_FLOW,
    STARTS_WITH,
    ActionName,
    In,
    Name,
    PageIn,
    Reference,
    RunStatus,
    Search,
    TriggerKind,
    _named,
)
from apps.flow.schemas.steps import Steps
from apps.flow.schemas.triggers import ManualTrigger, Trigger
from apps.flow.schemas.written import WrittenSteps, WrittenTrigger
from base.attempt_key import AttemptIn
from base.who_acted import says_platform


class FlowRefIn(In):
    id: UUID | None = Field(
        None,
        title=gettext_noop("Automation"),
        description=D_FLOW_ID,
        json_schema_extra=AN_AUTOMATION,
        examples=[EG_FLOW_ID],
    )
    flow: Reference | None = Field(
        None, validate_default=True, description=D_FLOW, json_schema_extra=AN_AUTOMATION_SAID, examples=["welcome"]
    )

    @field_validator("flow")
    @classmethod
    def _flow_named(cls, value: str | None, info: ValidationInfo) -> str | None:
        return _named(value, info, "id", NO_FLOW)


class FlowListIn(PageIn):
    search: Search | None = Field(
        None,
        description="Words of its name, or of the event that starts it or the actions it runs as the screens say them in "
        "the person's language; their internal names find nothing.",
        examples=["welcome"],
    )
    enabled: bool | None = Field(
        None,
        description="true: only the ones that are on; false: only the paused ones.",
        examples=[True],
    )
    trigger_kind: TriggerKind | None = Field(
        None,
        description="Keep the ones that start this way: event, schedule, at or manual.",
        examples=["event"],
    )
    sort: Literal["-updated_at", "updated_at", "name", "-name"] = Field(
        "-updated_at",
        description="`-updated_at`: the last touched first; `name`: by name.",
        examples=["name"],
    )


class CreateIn(AttemptIn, In):
    name: Name = Field(
        "",
        description="What the owner reads in the list; empty: the Hub's name for an automation without one, in the "
        "person's language.",
        examples=["Thank big sales"],
    )
    trigger: Trigger = Field(
        default_factory=lambda: ManualTrigger(kind="manual"),
        title=STARTS_WITH,
        description=D_TRIGGER,
        examples=[EG_EVENT_TRIGGER],
    )
    steps: Steps = Field(default_factory=list, description=D_STEPS, examples=[[EG_TASK_STEP]])
    draft_id: UUID | None = Field(
        None,
        title=gettext_noop("Draft"),
        description="The assistant's draft it is created from: it is marked as used in the same step.",
        json_schema_extra=A_DRAFT,
        examples=[EG_DRAFT_ID],
    )
    # Out of the schema the assistant and the API docs read: only the gallery's button sends it.
    gallery_card: SkipJsonSchema[str] = Field(
        "",
        max_length=GALLERY_CARD_MAX_LENGTH,
        description="The id of the gallery card whose «Use this one» creates it, sent only by that button: the card "
        "then says how this automation is. Empty for any other.",
    )


class DuplicateIn(AttemptIn, FlowRefIn):
    """The automation to copy: the same attempt sent again answers the copy it made."""


class UpdateIn(FlowRefIn):
    name: Name | None = Field(
        None,
        description="A new name; empty: the Hub's name for an automation without one, in the person's language.",
        examples=["Monday review"],
    )
    trigger: Trigger | None = Field(
        None, title=STARTS_WITH, description=D_TRIGGER, examples=[EG_SCHEDULE_TRIGGER]
    )
    steps: Steps | None = Field(None, description=D_STEPS, examples=[[EG_TASK_STEP]])


class CheckIn(In):
    steps: Steps | None = Field(None, description=D_STEPS)


class CheckOut(Schema):
    calls: int = Field(description="How many calls to another system it checked.")


class EnabledIn(FlowRefIn):
    enabled: bool = Field(description="true: turn it on; false: pause it.", examples=[True])


class GrantIn(FlowRefIn):
    operations: list[Annotated[ActionName, StringConstraints(max_length=96)]] = Field(
        max_length=100,
        title=gettext_noop("Permissions"),
        description="The whole list of actions and reads it may run, by name; what is not here is withdrawn.",
        examples=[["task.task.create", "customer.note.add"]],
    )


class StatusIn(In):
    event: str = Field(
        min_length=1,
        max_length=EVENT_MAX_LENGTH,
        description="The event it starts with.",
        examples=["sale.sale.completed"],
    )
    operation: str = Field(
        min_length=1, max_length=96, description="The action it may run.", examples=["task.task.create"]
    )


class LastRunOut(Schema):
    id: UUID = Field(description="The run's id.")
    status: RunStatus = Field(description="How it is: " + D_RUN_STATUS)
    started_at: dt.datetime = Field(description="When it started. " + D_MOMENT)


class FixedByAppOut(Schema):
    """What its app fixes today on an automation built from one of its recipes, which is not taken off from the
    automation: the data its «Only when…» has a condition on while it starts on ``event``, and, by step id
    and tool, the fixed data of its «Ask the agent» steps. Another value of the owner's goes; leaving one out is
    refused (``flow.recipe_fixed``)."""

    app: str = Field(description="The app whose recipe it was built from, by its id (`appointment`).")
    app_name: str = Field(description="That app's name, in the reader's language.")
    event: str = Field(description="The event its recipe starts on.")
    filter: list[str] = Field(description="The paths of what the event brings that its «Only when…» keeps a condition on.")
    pinned: dict[str, dict[str, list[str]]] = Field(
        description="By step id and then by action, the data its AI steps keep fixed."
    )


class FlowOut(Schema):
    id: UUID = Field(description="The automation's id.")
    name: str = Field(description="Its name, as the list shows it.")
    enabled: bool = Field(description="true: it is on; false: it is paused.")
    trigger: WrittenTrigger = Field(description="When it starts, by its `kind`: event, schedule, at or manual.")
    trigger_label: str = Field(
        description="When it starts, in the reader's words, as its row says it under its name: «When a sale is charged», "
        "«Every Friday at 6:00 PM», «Once, on Nov 2, 2026, 10:00 AM»."
    )
    steps: WrittenSteps = Field(description="What it does, in order, each step by its `kind`.")
    grants: list[ActionName] = Field(description="The actions and reads it may run, by name.")
    required_grants: list[ActionName] = Field(description="The actions and reads its steps run, by name.")
    missing_grants: list[ActionName] = Field(
        description="Of those its steps run, the ones it may not run yet; while any is missing it does nothing."
    )
    state: Literal["active", "paused", "unfinished"] = Field(
        description="As its row says it: paused when off; unfinished when on without every permission it asks for, "
        "so it does nothing yet; otherwise active."
    )
    version: int = Field(
        description="Goes up by one each time its trigger or its steps change; a run goes on with the one it started with."
    )
    next_fire_at: dt.datetime | None = Field(
        description="When a schedule or a date next starts it; empty for the others and when paused. " + D_MOMENT
    )
    created_at: dt.datetime = Field(description="When it was created. " + D_MOMENT)
    updated_at: dt.datetime = Field(description="When it last changed. " + D_MOMENT)
    created_by: str = Field(description="Who created it: " + D_ACTED_BY)
    created_by_platform: bool = says_platform("created_by")
    updated_by: str = Field(description="Who changed it last: " + D_ACTED_BY)
    updated_by_platform: bool = says_platform("updated_by")
    last_run: LastRunOut | None = Field(description="Its latest run; empty when it never ran.")
    fixed_by_app: FixedByAppOut | None = Field(
        None, description="What its app keeps fixed, when it was built from a recipe; empty otherwise."
    )
    gallery_card: str = Field(description="The id of the gallery card it was created with; empty for the rest.")


class StatusOut(Schema):
    total: int = Field(
        description="Automations that start with the event and may run the action."
    )
    enabled: int = Field(description="Of those, the ones that are on.")
    unfinished: int = Field(
        description="Automations that start with the event and hold no permission yet."
    )
