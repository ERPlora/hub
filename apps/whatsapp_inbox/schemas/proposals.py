"""Schemas of what the agent proposed and waits for the yes of somebody of the team (WHATSAPP_INBOX-F22, F25)."""

import datetime as dt
from typing import Literal
from uuid import UUID

from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import ConfigDict

from apps.whatsapp_inbox.schemas.fields import A_CONVERSATION, A_PROPOSAL, CONVERSATION


class ProposalListIn(Schema):
    model_config = ConfigDict(json_schema_extra={"examples": [{"conversation_id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c01"}]})

    conversation_id: UUID = Field(
        title=CONVERSATION, description="The conversation's id.", json_schema_extra=A_CONVERSATION
    )


class ProposalRefIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Cancellation"),
        description="The change's id, from `whatsapp_inbox.proposal.list`.",
        json_schema_extra=A_PROPOSAL,
    )


class ProposalAnswerIn(ProposalRefIn):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"id": "0199c3a0-5b1e-7c42-9a10-3f6d2b8e4c05", "approve": True}]}
    )

    approve: bool = Field(
        title=gettext_noop("Answer"), description="true: yes, it is made now; false: no, nothing changes."
    )


class ProposalOut(Schema):
    id: UUID = Field(description="The change's id.")
    conversation_id: UUID = Field(description="The conversation it was asked for in.")
    action: str = Field(description="What it does, in the reader's language («Cancel an appointment»).")
    about: str = Field(description="What it is about, in the reader's language: whose booking, its day and its hour; empty for whoever may not read it.")
    may_approve: bool = Field(description="Whether the reader may say yes: it takes the right to do it themselves.")
    expires_at: dt.datetime = Field(description="Until when it waits.")
    created_at: dt.datetime = Field(description="When it was asked for.")


class ProposalsOut(Schema):
    rows: list[ProposalOut] = Field(description="The changes that wait, the oldest first.")


class ProposalAnsweredOut(Schema):
    id: UUID = Field(description="The change's id.")
    status: Literal["done", "failed", "refused"] = Field(
        description="done, failed (accepted, but it could not be done) or refused.",
        json_schema_extra={"choices_of": "proposal_status"},
    )
