"""Schemas of the questions a run asks a person (``flow.question.*``, FLOW-F28 to F30), of their answers and of what
the bell and the device tell of them (FLOW-F40)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema

from apps.flow.schemas.fields import (
    A_QUESTION,
    ASK_THEN,
    D_MOMENT,
    EG_FLOW_ID,
    EG_QUESTION_ID,
    EG_RUN_ID,
    In,
    RunStatus,
    _text,
)
from base.schemas.assistant import AssistantFieldOut


class QuestionListIn(In):
    pass


class QuestionRefIn(In):
    id: UUID = Field(
        title=gettext_noop("Question"),
        description="The question's id, from `flow.question.list`.",
        json_schema_extra=A_QUESTION,
        examples=[EG_QUESTION_ID],
    )


class AnswerIn(QuestionRefIn):
    approve: bool = Field(
        title=gettext_noop("Answer"),
        description="true: yes, the automation goes on; false: no, it does what its step says.",
        examples=[False],
    )
    note: _text(500) = Field(
        "", description="A note for the history, optional.", examples=["The customer already paid in cash."]
    )


class QuestionOut(Schema):
    id: UUID = Field(description="The question's id.", examples=[EG_QUESTION_ID])
    flow_id: UUID = Field(description="The id of the automation that asks.", examples=[EG_FLOW_ID])
    flow_name: str = Field(description="The name of the automation that asks.", examples=["Unpaid invoices"])
    run_id: UUID = Field(description="The id of the run that waits on the answer.", examples=[EG_RUN_ID])
    title: str = Field(description="What it asks.", examples=["Send the payment reminder to Ana López?"])
    details: str = Field(description="What else it says, under the question; may be empty.")
    role: Literal["", "manager", "employee"] = Field(
        description="Who it was asked of: '' whoever runs the business, `manager` or `employee`.",
        json_schema_extra={"choices_of": "asked_of"},
    )
    on_no: Literal["stop", "continue"] = Field(
        description="What a no does: `stop` ends the run; `continue` carries it on.", json_schema_extra=ASK_THEN
    )
    on_timeout: Literal["no", "stop", "continue"] = Field(
        description="What happens when nobody answers in time: `no` does what a no does; `stop` ends the run; "
        "`continue` carries it on.",
        json_schema_extra=ASK_THEN,
    )
    expires_at: dt.datetime = Field(description="Until when it can be answered. " + D_MOMENT)
    created_at: dt.datetime = Field(description="When it was asked. " + D_MOMENT)
    action: str = Field(
        "",
        description="What the change the assistant wants in this step does, as the History names it, in the language "
        "of whoever asks («Cancel a reservation»); '' for a question an «Ask someone first» step asks.",
    )
    fields: list[AssistantFieldOut] = Field(
        default_factory=list,
        description="The data of the assistant's change in this step, as its confirmation card in the chat says "
        "them, read for whoever asks: a moment in their language at the business's hour, a record by its name only "
        "if they may read it, an amount in cents as `money`; none for a question an «Ask someone first» step asks.",
    )


class QuestionPageOut(Schema):
    rows: list[QuestionOut] = Field(description="The questions waiting, the soonest to expire first, up to 100.")


class AnsweredOut(Schema):
    id: UUID = Field(description="The question's id.")
    run_id: UUID = Field(description="The id of the run that waited on it.")
    status: RunStatus = Field(description="How its run is after the answer.")


class PendingCountIn(In):
    pass


class PendingCountOut(Schema):
    count: int = Field(description="How many questions wait for this person's answer.")
    earliest: dt.datetime | None = Field(description="When the first of them expires; empty when there is none.")


class QuestionNoticesIn(In):
    since: dt.datetime | None = Field(
        None, description="Only the questions asked from this instant on; empty = the last 24 hours."
    )
    limit: int = Field(20, ge=1, le=100, description="How many, the newest first (1 to 100).")


class QuestionNoticeOut(Schema):
    id: UUID = Field(description="The question's id.")
    at: dt.datetime = Field(description="When it was asked.")
    flow_name: str = Field(description="The automation that asks.")
    asks: str = Field(description="What it asks; for a change the assistant wants, its action in the reader's language.")


class QuestionNoticesOut(Schema):
    rows: list[QuestionNoticeOut] = Field(description="The questions still waiting, the newest first.")
