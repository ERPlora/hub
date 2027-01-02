"""Schemas of the conversations: the inbox's list with its unread figures and one conversation; reading it, assigning
it, its status, its view and its customer card. What every list and every reference to a conversation share is here
too: a page, and a conversation by its id or as a person names it."""

from datetime import date, datetime
from typing import Annotated, Any, Generic, Literal, TypeVar
from uuid import UUID

from django.utils.translation import gettext_lazy as _
from django.utils.translation import gettext_noop
from ninja import Field, Schema
from pydantic import StringConstraints, ValidationInfo, field_validator

from base.schemas.assistant import names
from base.sensitive import CUSTOMER_CONTACT

T = TypeVar("T")

WHICH_CONVERSATION = _("Say which conversation: its id, its contact or its subject.")
ONE_ASSIGNEE = _("Choose one person, yourself (“me”) or nobody.")
ONE_CUSTOMER = _("Choose a customer card, create one or unlink it.")
UNKNOWN_ASSIGNED = _("Choose “me”, “none” or a person's id.")

ConversationStatus = Literal["open", "pending", "closed"]
ViewName = Literal["important", "other"]

CONVERSATION = gettext_noop("Conversation")
CONVERSATION_REFERENCE = (
    "The name of the contact or of their customer card, the subject, or (for whoever sees the customers' contact "
    "details) the address, when the id is not known; several threads of one contact name the latest."
)
ASSIGNEE_REFERENCE = "The person's name, username or email, or «me» for the caller, when the id is not known."
CARD_REFERENCE = "The card's name (or a part of it), phone or email, when its id is not known."
# The assistant's card names a conversation as the inbox calls it, and a customer card by Customers' own read. What a
# write takes by the words a person said, it reads as that write finds it, with the read the write checks them with
# before its card (queries/said.py): the conversation, the person it goes to and the card it is joined to.
A_CONVERSATION = names("email_inbox.conversation.detail", name=("display_name",))
A_CUSTOMER = names("customer.customer.detail")
A_CONVERSATION_SAID = {
    "name_of": "id",
    **names("email_inbox.conversation.find", by="conversation", name=("display_name",), as_said=True, unless=("id",)),
}
A_ASSIGNEE_SAID = names("email_inbox.conversation.assignee", by="assignee", as_said=True)
A_CUSTOMER_SAID = names("email_inbox.conversation.customer", by="customer", as_said=True)


def bounded(max_length: int, min_length: int = 0) -> Any:
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


def blank(value: object) -> bool:
    return value is None or (isinstance(value, str) and not value.strip())


Reference = bounded(200)


class PageIn(Schema):
    limit: int = Field(50, ge=1, le=100, description="How many rows to return, at most 100.")
    offset: int = Field(0, ge=0, description="How many rows to skip, to read the next pages.")


class Page(Schema, Generic[T]):
    rows: list[T] = Field(description="The rows of this page.")
    total: int = Field(description="How many rows match, across every page.")
    limit: int = Field(description="The page size asked for.")
    offset: int = Field(description="The rows skipped.")


class ConversationRefIn(Schema):
    """A conversation by its ``id`` or as a person names it (``conversation``); the id wins."""

    id: UUID | None = Field(
        None,
        title=CONVERSATION,
        description="The conversation's id.",
        json_schema_extra=A_CONVERSATION,
        examples=["01a2cf4a-3acd-742a-bf1a-bc0d7c361c63"],
    )
    conversation: Reference | None = Field(
        None,
        validate_default=True,
        description=CONVERSATION_REFERENCE,
        json_schema_extra=A_CONVERSATION_SAID,
        examples=["Ana García"],
    )

    @field_validator("conversation")
    @classmethod
    def _named(cls, value: str | None, info: ValidationInfo) -> str | None:
        if info.data.get("id") is None and blank(value):
            raise ValueError(WHICH_CONVERSATION)
        return value


class ConversationPageIn(ConversationRefIn, PageIn):
    pass


def _is_uuid(value: str) -> bool:
    try:
        UUID(value)
    except ValueError:
        return False
    return True


class ConversationListIn(PageIn):
    account_id: UUID | None = Field(
        None,
        description="Only this account's; empty: every account one has access to.",
        examples=["01a2cf4a-3acc-746e-a3ea-4f49a79af87d"],
    )
    view: ViewName = Field(
        "important", description="important (people's emails) or other (newsletters, notices).", examples=["important"]
    )
    search: bounded(120) | None = Field(
        None,
        description="Part of the contact's or customer card's name, of the subject or of an email's text, or (for "
        "whoever sees the customers' contact details) of the address.",
        examples=["christmas dinner"],
    )
    status: ConversationStatus | None = Field(
        None, description="Only open, pending or closed conversations.", examples=["open"]
    )
    assigned: bounded(40) | None = Field(
        None, description="«me» (assigned to the caller), «none» or a person's id.", examples=["me"]
    )
    unread: bool | None = Field(
        None, description="True: only those with unread emails; false: the others.", examples=[True]
    )
    customer_id: UUID | None = Field(
        None,
        description="Only the conversations of this customer card.",
        examples=["01a2cf4a-3acd-742a-bf1a-bc0e3c3d661b"],
    )
    awaiting_reply: bool | None = Field(
        None,
        description="True: only the open ones whose last email is the other side's (somebody wrote and nobody "
        "answered yet, opened or not); false: the others.",
        examples=[True],
    )
    received_since: date | None = Field(
        None,
        description="Only those whose last email from the other side came on this day (YYYY-MM-DD, on the business's "
        "clock) or later.",
        examples=["2026-12-01"],
    )
    order: Literal["newest", "oldest"] = Field(
        "newest", description="newest (latest activity first) or oldest.", examples=["newest"]
    )

    @field_validator("assigned")
    @classmethod
    def _assigned(cls, value: str | None) -> str | None:
        if value is None or value in ("me", "none") or _is_uuid(value):
            return value
        raise ValueError(UNKNOWN_ASSIGNED)


class ConversationOut(Schema):
    id: UUID = Field(description="The conversation's id.")
    account_id: UUID = Field(description="Its email account.")
    account_address: str = Field(description="That account's address.")
    contact_address: str | None = Field(
        description="The other side's address (the one replies go to).", json_schema_extra=CUSTOMER_CONTACT
    )
    contact_name: str = Field(description="The other side's name, as their email brings it.")
    display_name: str = Field(
        description="What the inbox calls it: the customer card's name, the contact's name or the address (to "
        "whoever does not see the customers' contact details, masked: its first letter and its domain)."
    )
    subject: str = Field(description="The thread's subject.")
    customer_id: UUID | None = Field(description="The customer card it is joined to.")
    customer_name: str = Field(description="That card's name.")
    assigned_to_id: UUID | None = Field(description="The person it is assigned to.")
    assigned_to_name: str = Field(description="That person's name.")
    status: ConversationStatus = Field(description="open, pending (waiting for the other side) or closed.")
    view: ViewName = Field(description="important or other.")
    unread_count: int = Field(description="Emails from the other side nobody has read yet.")
    has_attachments: bool = Field(description="Whether an email of it carries files.")
    last_message_at: datetime | None = Field(description="When the last email was sent.")
    last_message_subject: str = Field(description="The last email's subject.")
    last_message_preview: str = Field(description="The start of the last email's text.")
    last_message_direction: str = Field(description="inbound (the other side) or outbound (the business).")
    last_inbound_at: datetime | None = Field(description="When the other side's last email came.")
    awaiting_reply: bool = Field(description="Open, and its last email is the other side's.")
    created_at: datetime = Field(description="When the thread came into the inbox.")
    draft_author_id: UUID | None = Field(None, description="Who is writing a reply in it, in the inbox's list.")
    draft_author_name: str = Field("", description="Their name.")
    scheduled_state: Literal["", "scheduled", "failed"] = Field(
        "", description="Whether an email is scheduled in it: scheduled, failed when one could not leave, or empty."
    )


class UnreadFiguresOut(Schema):
    account_id: UUID = Field(description="An account one has access to.")
    important: int = Field(description="Its conversations with unread emails in «Important».")
    other: int = Field(description="Its conversations with unread emails in «Other».")


class ConversationPage(Page[ConversationOut]):
    unread: list[UnreadFiguresOut] = Field(
        description="Each account one has access to, in the inbox's order, with its unread conversations per view, "
        "whatever the search and the filters."
    )


class AssignIn(ConversationRefIn):
    assignee_id: UUID | None = Field(
        None,
        title=gettext_noop("Assigned to"),
        description="The id of the person to assign it to, who has access to the account.",
        json_schema_extra=names("base.hub_user.get"),
        examples=["01a2cf4a-3acd-742a-bf1a-bc0bb1a15129"],
    )
    unassign: bool = Field(
        False, title=gettext_noop("Remove assignment"), description="True: assign it to nobody.", examples=[False]
    )
    assignee: Reference | None = Field(
        None,
        validate_default=True,
        title=gettext_noop("Assigned to"),
        description=ASSIGNEE_REFERENCE,
        json_schema_extra=A_ASSIGNEE_SAID,
        examples=["Luis"],
    )
    only_if_unassigned: bool = Field(
        False,
        title=gettext_noop("Only if unassigned"),
        description="True («Assign to me»): refuse instead of taking it from somebody else.",
        examples=[True],
    )

    @field_validator("assignee")
    @classmethod
    def _one(cls, value: str | None, info: ValidationInfo) -> str | None:
        given = [info.data.get("assignee_id") is not None, bool(info.data.get("unassign")), not blank(value)]
        if sum(given) != 1:
            raise ValueError(ONE_ASSIGNEE)
        return value


class SetStatusIn(ConversationRefIn):
    status: ConversationStatus = Field(
        description="open, pending (waiting for the other side) or closed (done).", examples=["closed"]
    )


class MoveIn(ConversationRefIn):
    view: ViewName = Field(title=gettext_noop("Move to"), description="important or other.", examples=["other"])
    always: bool = Field(
        False,
        title=gettext_noop("Always this sender's"),
        description="True: the sender's next emails to this account go to that view too.",
        examples=[True],
    )


class LinkCustomerIn(ConversationRefIn):
    customer_id: UUID | None = Field(
        None,
        description="The id of the customer card to join it to.",
        json_schema_extra=A_CUSTOMER,
        examples=["01a2cf4a-3acd-742a-bf1a-bc0e3c3d661b"],
    )
    create: bool = Field(
        False,
        title=gettext_noop("Create card"),
        description="True: create a card with the sender's name and address, and join it.",
        examples=[True],
    )
    unlink: bool = Field(
        False, title=gettext_noop("Unlink"), description="True: take the card off the conversation.", examples=[False]
    )
    customer: Reference | None = Field(
        None,
        validate_default=True,
        description=CARD_REFERENCE,
        json_schema_extra=A_CUSTOMER_SAID,
        examples=["Ana García"],
    )

    @field_validator("customer")
    @classmethod
    def _one(cls, value: str | None, info: ValidationInfo) -> str | None:
        given = [
            info.data.get("customer_id") is not None,
            bool(info.data.get("create")),
            bool(info.data.get("unlink")),
            not blank(value),
        ]
        if sum(given) != 1:
            raise ValueError(ONE_CUSTOMER)
        return value
