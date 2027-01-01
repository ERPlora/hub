"""Schemas of the runs of an automation (``flow.flow.run``, ``flow.run.*``): running one by hand, the reaction
to an event, and how a run reads."""

import datetime as dt
from typing import Any
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.flow.models import EVENT_MAX_LENGTH
from apps.flow.schemas.fields import (
    A_RUN,
    D_ACTED_BY,
    D_MOMENT,
    D_RUN_STATUS,
    EG_CUSTOMER_ID,
    EG_FLOW_ID,
    EG_RUN_ID,
    In,
    Page,
    PageIn,
    RunStatus,
    TriggerKind,
)
from apps.flow.schemas.flows import FlowRefIn
from apps.flow.schemas.written import WrittenLog, WrittenSteps
from base.attempt_key import AttemptIn
from base.who_acted import says_platform


class RunIn(AttemptIn, FlowRefIn):
    input: dict[str, Any] = Field(
        default_factory=dict,
        description="What its steps read as `input.…` (empty: nothing).",
        examples=[{"customer_id": EG_CUSTOMER_ID, "reason": "Birthday this week"}],
    )


class RunRefIn(In):
    id: UUID = Field(
        title=gettext_noop("Automation run"),
        description="The run's id (its reference in the history).",
        json_schema_extra=A_RUN,
        examples=[EG_RUN_ID],
    )


class RunListIn(PageIn):
    limit: int = Field(
        20, ge=1, le=100, description="How many runs to return (1 to 100).", examples=[20]
    )
    flow_id: UUID = Field(description="The automation whose runs to read.", examples=[EG_FLOW_ID])
    status: RunStatus | None = Field(
        None,
        description="Keep the runs in this status: running, waiting, succeeded, stopped, failed or cancelled.",
        examples=["failed"],
    )


class ReactIn(In):
    """An event of the outbox, as the relay hands it over."""

    event_id: UUID = Field(
        title=gettext_noop("Reference of what happened"),
        description="The outbox event's id: one run per automation and event.",
    )
    event: str = Field(
        max_length=EVENT_MAX_LENGTH, title=gettext_noop("What happened"), description="The event's name."
    )
    payload: dict[str, Any] = Field(
        default_factory=dict, title=gettext_noop("What brought it"), description="What the event brought."
    )
    actor: str = Field(
        "",
        max_length=128,
        title=gettext_noop("Actor"),
        description="Who caused it (`flow_run:<id>` when a run did; `copy_recovery:<id>` when a recovery from a "
        "separate copy did, which starts no automation).",
    )


class RunOut(Schema):
    id: UUID = Field(description="The run's id (its reference in the history).")
    flow_id: UUID = Field(description="The id of the automation that ran.")
    flow_version: int = Field(description="The version of the automation it runs: the one it had when the run started.")
    status: RunStatus = Field(description="How it is: " + D_RUN_STATUS)
    trigger_kind: TriggerKind = Field(description="How it started: event, schedule, at (once, on a date) or manual.")
    event_name: str = Field(description="The event that started it (`sale.sale.completed`); empty for the other kinds.")
    input: dict[str, Any] = Field(
        description="What its steps read as `input.…`: what the event brought, or what was sent to run it by hand."
    )
    step_index: int = Field(description="The position of the step it is at, or stopped at, counting from 0.")
    steps_total: int = Field(description="How many steps it has.")
    steps: WrittenSteps = Field(
        description="Its steps as they were when it started (its version): the ones its log names by `step`, even "
        "after the automation changes."
    )
    log: WrittenLog = Field(
        description="What each step did, in order: its step id, `kind`, action (`operation`), `outcome` and when "
        "(`at`), with the reason of a failure in `error`."
    )
    error_code: str = Field(description="The code of the error that stopped it (`flow.not_allowed`); empty when none did.")
    error_message: str = Field(description="The reason of that error, in the caller's language; empty when none.")
    resume_at: dt.datetime | None = Field(
        description="When a waiting run carries on: the end of its wait or of the time to answer its question; empty "
        "when it waits on nothing. " + D_MOMENT
    )
    started_at: dt.datetime = Field(description="When it started. " + D_MOMENT)
    finished_at: dt.datetime | None = Field(description="When it ended; empty while it goes on. " + D_MOMENT)
    started_by: str = Field(description="Who started it: " + D_ACTED_BY)
    by_platform: bool = says_platform("started_by")
    resumable: bool = Field(
        description="Whether it stopped by an error at a step and can still be resumed there (`flow.run.retry`)."
    )


class RunDetailOut(RunOut):
    label: str = Field(
        description="The words it is named by, in the caller's language: its automation and when it started, as the "
        "History says it («Welcome · Oct 15, 2026, 9:00 PM»)."
    )


class RunPageOut(Page[RunOut]):
    failed: int = Field(
        description="Runs of this automation that stopped by an error, over all pages."
    )


class ReactOut(Schema):
    started: int
    skipped: int
