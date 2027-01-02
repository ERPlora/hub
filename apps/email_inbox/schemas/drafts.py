"""Schemas of the drafts: an email written in the Hub kept as its author leaves it, read back, thrown away, taken by
somebody else of the team, sent with a few seconds to take it back, and scheduled to leave later."""

from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import AwareDatetime, StringConstraints, model_validator

from apps.email_inbox.models import Draft
from apps.email_inbox.schemas.accounts import AN_ACCOUNT
from apps.email_inbox.schemas.conversations import A_CONVERSATION, CONVERSATION, Page, PageIn
from apps.email_inbox.schemas.messages import MessageOut
from apps.email_inbox.schemas.sending import (
    MAX_ATTACHMENTS,
    REPLY_OR_NEW,
    Address,
    AttachmentIn,
    SendIn,
    weighing_at_most,
)
from base.schemas.assistant import SYSTEM_DATUM
from base.sensitive import CUSTOMER_CONTACT

FORWARD_IS_NEW = _("A forward is a new email: give the account it leaves from, not a conversation.")

#: The most addresses one line of a draft (To, Cc) keeps.
MAX_RECIPIENTS = 100


class RecipientIn(Schema):
    address: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=254)] = Field(
        description="An address as typed: it is checked when the email is sent.", examples=["ana.garcia@gmail.com"]
    )
    name: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] = Field(
        "", description="Its name, when it was chosen from the customers.", examples=["Ana García"]
    )


class RecipientOut(Schema):
    address: str = Field(description="The address.")
    name: str = Field(description="Its name, or empty.")


class DraftSaveIn(Schema):
    send_key: UUID = Field(
        description="The draft's own key, new for each email written and the same at each save: its email leaves with "
        "it, so it never leaves twice.",
        json_schema_extra={"attempt_key": True},
    )
    conversation_id: UUID | None = Field(
        None,
        title=CONVERSATION,
        description="The conversation a reply is written in. Leave it out for a new email of account_id.",
        json_schema_extra=A_CONVERSATION,
        examples=["01a2cf4a-3acd-742a-bf1a-bc0d7c361c63"],
    )
    account_id: UUID | None = Field(
        None,
        title=gettext_noop("Send from"),
        description="The account a new email is written from.",
        json_schema_extra=AN_ACCOUNT,
        examples=["01a2cf4a-3acc-746e-a3ea-4f49a79af87d"],
    )
    to: list[RecipientIn] | None = Field(
        default_factory=list,
        max_length=MAX_RECIPIENTS,
        description="Who it goes to; none keeps those it has (whoever does not see the customers' addresses).",
        examples=[[{"address": "ana.garcia@gmail.com", "name": "Ana García"}]],
    )
    cc: list[RecipientIn] | None = Field(
        default_factory=list,
        max_length=MAX_RECIPIENTS,
        description="Copied, if anyone; none keeps those it has.",
        examples=[[{"address": "eventos@labrasa.es", "name": ""}]],
    )
    bcc: list[RecipientIn] | None = Field(
        default_factory=list,
        max_length=MAX_RECIPIENTS,
        description="Copied unseen by the others, if anyone; none keeps those it has.",
        examples=[[{"address": "gerencia@labrasa.es", "name": ""}]],
    )
    answers_id: UUID | None = Field(
        None,
        description="A reply's email of its conversation it answers; left out at the first save, the other side's last. "
        "Answering another one later, with to left out, goes to whom that one asks.",
        examples=["01a2cf4a-3acd-742a-bf1a-bc0faaf7ca6e"],
    )
    reply_all: bool | None = Field(
        None,
        description="A reply to all (true): with cc left out (none), it copies everyone else the email it answers went "
        "to, without the account itself; a plain reply again (false), with cc empty. Left out, it stays as it is.",
        examples=[True],
    )
    forward_of_id: UUID | None = Field(
        None,
        description="The first save of a new email: the email it forwards, quoted below its text, and with all its "
        "files; kept_files keeps those that stay at each save after.",
        examples=["01a2cf4a-3acd-742a-bf1a-bc0faaf7ca6e"],
    )
    subject: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] = Field(
        "",
        description="The subject of a new email; a reply keeps its conversation's.",
        examples=["Christmas dinner for 12"],
    )
    text: str = Field(
        "",
        max_length=100_000,
        description="What it says.",
        examples=["Hello Ana, we have kept a table for 12 on 20 December at 21:00."],
    )
    kept_files: list[UUID] = Field(
        title=gettext_noop("Files kept"),
        default_factory=list,
        description="The ids of the files it already carries that stay; the others are taken off.",
        examples=[["01a2cf4a-3acd-742a-bf1a-bc1560b7bf95"]],
    )
    attachments: Annotated[list[AttachmentIn], weighing_at_most(MAX_ATTACHMENTS)] = Field(
        default_factory=list,
        description="Files added now; 25 MB at most with those that stay.",
        examples=[[{"name": "christmas-menu.pdf", "content_type": "application/pdf", "data": "JVBERi0xLjcK"}]],
    )
    version: int = Field(
        json_schema_extra=SYSTEM_DATUM,
        ge=0,
        description="The version this save starts from (0 for a new draft): one changed since is not written over.",
        examples=[0],
    )

    @model_validator(mode="after")
    def _reply_or_new(self) -> "DraftSaveIn":
        if (self.conversation_id is None) == (self.account_id is None):
            raise ValueError(str(REPLY_OR_NEW))
        if self.forward_of_id is not None and self.conversation_id is not None:
            raise ValueError(str(FORWARD_IS_NEW))
        return self


class DraftFileOut(Schema):
    id: UUID = Field(description="The file kept with the draft, or the forwarded email's file that goes with it.")
    name: str = Field(description="Its name.")
    content_type: str = Field(description="Its type.")
    size: int = Field(description="Its size, in bytes.")
    forwarded: bool = Field(
        False, description="A file of the forwarded email: brought from its mailbox when it leaves, not kept here."
    )


class DraftOut(Schema):
    id: UUID = Field(description="The draft.")
    send_key: UUID = Field(description="Its key: the one each save gives.")
    account_id: UUID = Field(description="The account it is written from.")
    account_address: str = Field(description="That account's address.")
    conversation_id: UUID | None = Field(description="The conversation of a reply; empty for a new email.")
    answers_id: UUID | None = Field(description="The email a reply answers.")
    to: list[RecipientOut] | None = Field(description="Who it goes to.", json_schema_extra=CUSTOMER_CONTACT)
    cc: list[RecipientOut] | None = Field(description="Copied.", json_schema_extra=CUSTOMER_CONTACT)
    bcc: list[RecipientOut] | None = Field(description="Copied unseen.", json_schema_extra=CUSTOMER_CONTACT)
    subject: str = Field(description="Its subject.")
    text: str = Field(description="What it says.")
    attachments: list[DraftFileOut] = Field(
        description="The files it carries: its own, then those of the email it forwards that go."
    )
    forward: bool = Field(description="Whether it forwards an email: it never leaves without it.")
    reply_all: bool = Field(description="Whether a reply answers all: what its composer says it is.")
    forward_of: MessageOut | None = Field(
        description="The email it forwards, as the thread shows it; none when it is no forward, and also for a forward "
        "whose email left the inbox or is out of reach of whoever asks."
    )
    author_id: UUID | None = Field(description="Who writes it.")
    author_name: str = Field(description="Their name.")
    mine: bool = Field(description="Whether whoever asks writes it: only they change it, send it or throw it away.")
    orphan: bool = Field(
        description="A scheduled one, or one not sent, whose author is gone or no longer reaches its account: whoever "
        "reaches it may take it."
    )
    status: Literal[*Draft.Status.values] = Field(
        description="draft; sending: on its way, still to be taken back; scheduled: leaving at send_at; failed: "
        "scheduled, and it could not leave."
    )
    send_at: datetime | None = Field(description="When one on its way or scheduled leaves.")
    saved_at: datetime = Field(description="When it was last saved.")
    version: int = Field(description="Its version, the one the next save starts from.")
    error: str = Field(description="Why it came back from its way without leaving, or why a scheduled one was not sent.")


class DraftRefIn(Schema):
    id: UUID = Field(
        title=gettext_noop("Draft"), description="The draft's id.", examples=["01a2cf4a-3acd-742a-bf1a-bc11dfe06e74"]
    )


class DraftSendIn(DraftRefIn):
    version: int = Field(
        json_schema_extra=SYSTEM_DATUM,
        ge=1,
        description="The version the person sees: one changed since is not sent.",
        examples=[3],
    )


class DraftEmailIn(SendIn):
    """A draft as the email it is, checked before it is sent: its Bcc with its other addresses, so a refusal names every
    address that is not one at once."""

    bcc: list[Address] = Field(default_factory=list, description="Copied unseen by the others.")


class DraftScheduleIn(DraftSendIn):
    send_at: AwareDatetime = Field(
        description="When it leaves: an instant to come, in ISO 8601 with its time zone.",
        examples=["2026-12-15T09:00:00+01:00"],
    )


class DraftListIn(PageIn):
    search: Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)] = Field(
        "", description="Text its addresses, subject or text hold.", examples=["deposit"]
    )
    scheduled: bool = Field(
        False, description="The person's scheduled emails, the soonest first, instead of their drafts.", examples=[True]
    )


class DraftRowOut(Schema):
    id: UUID = Field(description="The draft.")
    conversation_id: UUID | None = Field(description="The conversation of a reply; empty for a new email.")
    account_id: UUID = Field(description="The account it is written from.")
    account_address: str = Field(description="That account's address.")
    to: list[RecipientOut] | None = Field(description="Who it goes to.", json_schema_extra=CUSTOMER_CONTACT)
    subject: str = Field(description="Its subject (a reply's: its conversation's, with «Re:»).")
    recipients: str = Field(
        description="Who it goes to as the inbox names them: their names, else their addresses, masked to whoever "
        "does not see the customers' contact details."
    )
    preview: str = Field(description="The start of its text.")
    saved_at: datetime = Field(description="When it was last saved.")
    status: Literal[*Draft.Status.values] = Field(description="draft, sending, scheduled or failed (not sent).")
    send_at: datetime | None = Field(description="When a scheduled one leaves.")
    error: str = Field(description="Why a scheduled one was not sent.")
    version: int = Field(description="Its version: sending it now or changing its time names this one.")
    mine: bool = Field(description="Whether whoever asks scheduled it; else it is one not sent without its author.")


class DraftPage(Page[DraftRowOut]):
    """One page of the person's drafts, or of their scheduled emails."""


class ForConversationIn(Schema):
    conversation_id: UUID = Field(
        title=CONVERSATION,
        description="The conversation's id.",
        json_schema_extra=A_CONVERSATION,
        examples=["01a2cf4a-3acd-742a-bf1a-bc0d7c361c63"],
    )


class ForConversationOut(Schema):
    draft: DraftOut | None = Field(description="The reply being written in it, by whoever writes it; none if none.")
    scheduled: list[DraftOut] = Field(
        description="Its emails scheduled for later, whoever scheduled them, the soonest first; also those not sent."
    )
    reply_to: list[RecipientOut] | None = Field(
        description="Who a reply goes to unless it says otherwise.", json_schema_extra=CUSTOMER_CONTACT
    )


class DraftSentOut(Schema):
    id: UUID = Field(description="The draft on its way; its email takes this id when it leaves.")
    conversation_id: UUID | None = Field(description="The conversation of a reply; empty for a new email.")
    account_id: UUID = Field(description="The account it leaves from.")
    send_at: datetime = Field(description="When it leaves unless it is taken back before.")
    seconds_left: float = Field(description="How long until then, on the Hub's clock.")
    version: int = Field(description="The version it leaves with: asking it to leave names this one.")


class LeftOut(Schema):
    left: bool = Field(description="Whether it is in the sending queue now (or already was).")
    message_id: UUID | None = Field(description="Its email, once it left.")
    conversation_id: UUID | None = Field(description="Its conversation, once it left.")
    reason: str = Field(
        "",
        description="Why it did not leave: one on its way is a draft again, a scheduled one stays as it was. Empty when "
        "that send (its version) is no longer the current one.",
    )


class DueIn(Schema):
    """No input: the drafts on their way and the scheduled ones whose time came."""


class DueOut(Schema):
    emails: int = Field(description="Emails handed to the sending queue.")


class HandedOut(Schema):
    back: bool = Field(
        description="Whether the scheduled draft the email was is «Not sent» again: its server did not take the email."
    )
