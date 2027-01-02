"""How an answer says an automation's document and a run's log: with the schema they are written with, and the data as
they are kept."""

import datetime as dt
from typing import Annotated, Any, ClassVar, Literal

from ninja import Field, Schema

from apps.flow.schemas.dry_run import ClauseOut
from apps.flow.schemas.fields import QuestionRole
from apps.flow.schemas.steps import Step
from apps.flow.schemas.triggers import Trigger
from base.written_as import WrittenAs

StepKind = Literal["command", "query", "condition", "delay", "http", "ask", "assistant"]


class _Logged(Schema):
    nulls_left_out: ClassVar[bool] = True


class LogErrorOut(_Logged):
    code: str = Field(description="The code of the error (`flow.not_allowed`).")
    message: str = Field(description="Its reason, in the caller's language.")
    fields: dict[str, str] | None = Field(None, description="What is wrong with each datum, by its name, when it says so.")
    technical: str | None = Field(None, description="What the other side answered, as it came, when it did.")


class LogEntryOut(_Logged):
    """One entry of a run's log: what a step did. Only what its outcome has to say comes with it."""

    step: str = Field(description="The step's id.")
    kind: StepKind = Field(description="The step's kind.")
    operation: str | None = Field(None, description="The action or read it ran, by name.")
    outcome: Literal[
        "done", "found", "not_found", "passed", "stopped", "waiting", "waited", "failed", "resumed", "skipped",
        "calling", "called", "asking", "answered", "expired", "thinking", "assistant_used", "assistant_answered",
        "assistant_proposed", "assistant_pinned_empty",
    ] = Field(description="What happened at the step.")
    ok: bool | None = Field(None, description="Whether what the assistant used went well (`assistant_used`).")
    fields: list[str] | None = Field(
        None, description="The fixed data that were empty, so the action was not used (`assistant_pinned_empty`)."
    )
    text: str | None = Field(None, description="What the assistant answered (`assistant_answered`).")
    role: QuestionRole | None = Field(None, description="Who was asked (`asking`); empty: whoever runs the business.")
    approved: bool | None = Field(None, description="The answer, yes or no (`answered`).")
    note: str | None = Field(None, description="The note of who answered (`answered`).")
    host: str | None = Field(None, description="The system it called (`calling`, `called`).")
    status: int | None = Field(None, description="The HTTP status the call answered (`called`).")
    continued: bool | None = Field(None, description="true: it failed and the run went on (`failed`).")
    at: dt.datetime = Field(description="When. ISO 8601 date and time, in UTC.")
    by: str | None = Field(None, description="Who resumed it (`resumed`) or answered it (`answered`).")
    count: int | None = Field(None, description="How many rows the read found (`found`).")
    seconds: int | None = Field(None, description="How long the wait is, in seconds (`waiting`, `waited`).")
    until: dt.datetime | None = Field(None, description="Until when it waits. ISO 8601 date and time, in UTC.")
    failed: list[ClauseOut] | None = Field(None, description="The comparisons that did not hold (`stopped`, `skipped`).")
    error: LogErrorOut | None = Field(None, description="Why it failed (`failed`).")


WrittenTrigger = Annotated[dict[str, Any], WrittenAs(Trigger)]
WrittenSteps = list[Annotated[dict[str, Any], WrittenAs(Step)]]
WrittenLog = list[Annotated[dict[str, Any], WrittenAs(LogEntryOut)]]
