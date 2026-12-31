"""Schemas of the agent's turn in a conversation (``whatsapp_inbox.agent_turn.*``): system only."""

from typing import Any
from uuid import UUID

from ninja import Field, Schema


class HearIn(Schema):
    """What ``whatsapp_inbox.message.received`` says."""

    id: UUID = Field(description="The message.")
    auto_reply_paused: bool = Field(False, description="Whether a person of the team had the conversation then.")


class HeardOut(Schema):
    heard: bool = Field(description="Whether the agent is to answer it.")


class TurnRefIn(Schema):
    conversation_id: UUID = Field(description="The conversation.")


class ClaimedOut(Schema):
    claimed: bool = Field(description="Whether the turn is the caller's.")
    lease: UUID | None = Field(None, description="What the caller holds it with.")
    task: dict[str, Any] = Field(default_factory=dict, description="What the agent works on (``apps.agent.task.Task``).")
    messages: list[dict[str, Any]] = Field(default_factory=list, description="What it is told and got so far.")
    continuation: str | None = Field(None, description="What erplora.com gave with the last calls.")


class CallIn(Schema):
    id: str = Field(max_length=200, description="The call's id, as the model gave it.")
    name: str = Field(max_length=200, description="The tool it asks for.")
    arguments: str = Field("{}", max_length=200_000, description="Its data, as JSON text.")


class RoundIn(TurnRefIn):
    lease: UUID = Field(description="What the turn is held with.")
    text: str = Field("", max_length=200_000, description="What the model said with its calls.")
    calls: list[CallIn] = Field(min_length=1, max_length=64, description="What it asks for.")
    continuation: str | None = Field(None, description="What erplora.com gave with the calls.")


class RoundOut(Schema):
    go_on: bool = Field(description="False: the turn ends here, as a person has the conversation.")
    messages: list[dict[str, Any]] = Field(default_factory=list, description="The turn so far, with what each call gave.")
    continuation: str | None = Field(None, description="What goes with the next question.")


class FinishIn(TurnRefIn):
    lease: UUID = Field(description="What the turn is held with.")
    text: str = Field("", max_length=200_000, description="The WhatsApp to send; empty when there is none.")
    also: dict[str, str] = Field(default_factory=dict, description="The menu to send after it and what is left to the team.")
    failure: str = Field("", max_length=96, description="Why it did not answer; empty when it did.")


class FinishedOut(Schema):
    sent: bool = Field(description="Whether the customer was written to.")


class DueIn(Schema):
    """No input: every conversation of the business."""


class ResumedOut(Schema):
    count: int = Field(description="How many.")
