"""Schemas of «Try it» (``flow.flow.test``, ``flow.event.sample``): the automation walked against the last
real event of the business, step by step, executing nothing."""

import datetime as dt
import json
from typing import Annotated, Any, Literal
from uuid import UUID

from ninja import Field, Schema

from apps.flow import document
from apps.flow.models import EVENT_MAX_LENGTH
from apps.flow.schemas.catalog import DatumKind
from apps.flow.schemas.fields import (
    D_MOMENT,
    D_STEPS,
    D_TRIGGER,
    D_TRIGGER_IN_WORDS,
    EG_EVENT_TRIGGER,
    EG_FLOW_ID,
    EG_TASK_STEP,
    ActionName,
    In,
    Operator,
)
from apps.flow.schemas.steps import Step
from apps.flow.schemas.triggers import Trigger
from base.schemas.assistant import AssistantFieldOut
from base.written_as import WrittenAs


class TestDocumentIn(In):
    trigger: Trigger = Field(description=D_TRIGGER)
    steps: list[Step] = Field(max_length=document.MAX_STEPS, description=D_STEPS)


class TestIn(In):
    id: UUID | None = Field(
        None, description="The automation, when it is saved: its permissions are taken from it.", examples=[EG_FLOW_ID]
    )
    document: str = Field(
        max_length=200_000,
        description="The automation to try, saved or not, as JSON text: `{\"trigger\": …, \"steps\": […]}`. "
        + D_TRIGGER_IN_WORDS,
        json_schema_extra={"json_of": "flow.flow.create"},
        examples=[json.dumps({"trigger": EG_EVENT_TRIGGER, "steps": [EG_TASK_STEP]})],
    )


class SampleIn(In):
    event: str = Field(
        min_length=1, max_length=EVENT_MAX_LENGTH, description="The event's name.", examples=["sale.sale.completed"]
    )


class SampleOut(Schema):
    found: bool = Field(description="Whether the event has happened here; false: the rest is empty.")
    event: str = Field(description="The event's name.", examples=["sale.sale.completed"])
    at: dt.datetime | None = Field(description="When it last happened; empty when it never did. " + D_MOMENT)
    payload: dict[str, Any] = Field(
        description="What it brought, as its steps read it under `input.…`; amounts in cents.",
        examples=[{"sale_number": "20261015-0042", "total": 12850, "customer_id": None}],
    )
    amounts: dict[str, str] = Field(
        description="The amounts it brought, by path (input.total), in its currency, as a person reads them."
    )
    kinds: dict[str, DatumKind] = Field(
        description="What each datum it brought is, by path: an amount is in cents in `payload` and to compare, and a "
        "text of a step writes it as money."
    )


class ClauseOut(Schema):
    path: str = Field(description="The datum compared, by its path (`input.total`).")
    op: Annotated[str, WrittenAs(Operator)] = Field(description="How it is compared: eq, neq, in, exists, contains, gt, gte, lt or lte.")
    value: Any = Field(description="What it is compared with.")


class PinnedOut(Schema):
    tool: str = Field(description="The tool the step fixes it for, by name.")
    field: str = Field(description="The datum of that tool it fixes.")
    said: AssistantFieldOut | None = Field(
        None,
        description="What it would be in this trial, as the card of the change says it, read as whoever "
        "tries it: a record by its name, never by its id. Null when empty, unknown, or a record they may not read "
        "(the card leaves it out).",
    )
    state: Literal["filled", "empty", "unknown"] = Field(
        description="`filled`; `empty`: its tool would not be used; `unknown`: it reads a step that does not run here.",
        json_schema_extra={"choices_of": "pinned_state"},
    )


class TestStepOut(Schema):
    id: str = Field(description="The step's id.")
    kind: Literal["command", "query", "condition", "delay", "http", "ask", "assistant"] = Field(
        description="The step's kind: an action, a read, a condition, a wait, a call to another system, a question "
        "to a person or an AI step.",
        json_schema_extra={"choices_of": "step_kind"},
    )
    outcome: Literal[
        "high_risk",
        "would_run",
        "stops_here",
        "cannot_tell",
        "waits",
        "refused",
        "not_allowed",
        "unavailable",
        "not_reached",
        "skipped",
        "would_call",
        "would_ask",
        "would_ask_assistant",
    ] = Field(
        description="What it would do: `would_run`; `stops_here` (a condition that does not hold); `cannot_tell` (it "
        "reads a step not known here); `waits`; `refused` (its data say no); `not_allowed` (no permission yet); "
        "`unavailable` (the action is gone); `high_risk` (it needs a person); `not_reached`; `skipped` (its «Only "
        "if…» does not hold); `would_call`; `would_ask`; `would_ask_assistant`.",
        json_schema_extra={"choices_of": "test_outcome"},
    )
    operation: ActionName = Field("", description="The action or read it runs, by name; empty for the other kinds.")
    params: dict[str, Any] = Field(
        {}, description="The data it would get, with the paths and the `{{…}}` already filled in from the sample."
    )
    empty: list[str] = Field([], description="The data of the step that would come out empty, by name (`title`).")
    unknown: list[str] = Field(
        [], description="The fields of the step that read a step that does not run here, by name (`title`; `body` of a call)."
    )
    errors: dict[str, str] = Field({}, description="Of a `refused` step, why each datum is refused, by name.")
    failed: list[ClauseOut] = Field(
        [], description="The comparisons that do not hold: of a condition that stops here or an «Only if…» that skips it."
    )
    seconds: int | None = Field(None, description="Of a wait, how many seconds it waits.")
    pinned: list[PinnedOut] = Field([], description="The data an «Ask the agent» step keeps fixed, action by action.")


class TestOut(Schema):
    sample: SampleOut = Field(
        description="The last real event it is tried against; `found` is false when there is none, as for an "
        "automation that does not start on an event."
    )
    starts: bool = Field(description="Whether that event would start it: false when its «Only when…» does not hold.")
    trigger_failed: list[ClauseOut] = Field(description="The comparisons of its «Only when…» that do not hold.")
    steps: list[TestStepOut] = Field(description="What each step would do, in order.")
