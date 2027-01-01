"""The conversations: how a person names one, how every read and write returns it, and the inbox's list with its
unread figures."""

import datetime as dt
from collections.abc import Callable
from uuid import UUID

from django.db.models import Count, Exists, OuterRef, Q, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import operation

from apps.customer.queries.contact import holds, masked_address, sees_contact
from apps.customer.search import name_key, normalize
from apps.email_inbox.models import Conversation, Draft, Message
from apps.email_inbox.models.drafts import ACTIVE, LATER
from apps.email_inbox.queries import access
from apps.email_inbox.schemas.conversations import (
    ConversationListIn,
    ConversationOut,
    ConversationPage,
    ConversationRefIn,
    PageIn,
)
from base.business import business_zone
from base.ordering import list_order
from base.queries.people import hub_user_of, team_name_at, with_shown_names
from base.text_search import contains_text

NO_CONVERSATION_MATCHES = _("No conversation matches “%(reference)s”.")
SEVERAL_CONVERSATIONS_MATCH = _("Several people match “%(reference)s”: say the subject or choose it in the inbox.")
NO_SEARCH_BY_ADDRESS = _("You do not see the customers' addresses, so you cannot look for one.")

CONVERSATION_NOT_FOUND_CODE = "email_inbox.conversation_not_found"
CONVERSATION_AMBIGUOUS_CODE = "email_inbox.conversation_ambiguous"

#: Somebody waiting for an answer: an open conversation whose last email is the other side's, opened or not.
AWAITING_REPLY = Q(status=Conversation.Status.OPEN, last_message_direction=Message.Direction.INBOUND)

#: How many of a reference's matches are told apart: enough to see whether they are one contact's threads.
_MATCHES_READ = 20


def actor_id(ctx: OperationContext) -> UUID | None:
    """The calling person's id in the business's database; ``None`` for no person."""
    person = hub_user_of(ctx)
    return None if person is None else person.pk


def refuse_addresses(ctx: OperationContext, said: str) -> None:
    """Looking for a conversation by an address is refused to whoever does not see the customers' contact details: the
    answer would tell whose address it is."""
    if "@" in said and not sees_contact(ctx):
        raise PermissionDenied(str(NO_SEARCH_BY_ADDRESS))


def _matching(ctx: OperationContext, reference: str) -> QuerySet[Conversation]:
    """The reachable conversations ``reference`` names: its address as such; else, as people say a name, the contact's
    name, the live card's name or the subject."""
    rows = access.conversations_of(ctx)
    said = reference.strip()
    refuse_addresses(ctx, said)
    if "@" in said:
        return rows.filter(contact_key=said.lower())
    wanted = name_key(said)
    if not wanted:
        return rows.none()
    # Cards: narrowed by the first word of their search text, then compared whole.
    first = wanted.split()[0]
    cards = rows.filter(customer__deleted_at__isnull=True, customer__search_text__startswith=first)
    by_card = [pk for pk, name in cards.values_list("id", "customer__name")[:_MATCHES_READ] if name_key(name) == wanted]
    return rows.filter(Q(contact_search=wanted) | Q(subject__iexact=said) | Q(pk__in=by_card))


def _named_id(ctx: OperationContext, reference: str) -> UUID:
    """The conversation ``reference`` names: the latest thread of the one contact it fits; ``NotFound`` for none and
    ``Conflict`` when it fits several contacts."""
    found = list(
        _matching(ctx, reference)
        .order_by("-last_message_at", "-id")
        .values_list("id", "contact_key", "customer_id", "customer__deleted_at")[:_MATCHES_READ]
    )
    if not found:
        raise NotFound(str(NO_CONVERSATION_MATCHES % {"reference": reference}), code=CONVERSATION_NOT_FOUND_CODE)
    people = {card if card is not None and deleted is None else contact for _, contact, card, deleted in found}
    if len(people) > 1:
        raise Conflict(str(SEVERAL_CONVERSATIONS_MATCH % {"reference": reference}), code=CONVERSATION_AMBIGUOUS_CODE)
    return found[0][0]


def find_conversation(
    ctx: OperationContext, conversation_id: UUID | None, reference: str | None = None, *, lock: bool = False
) -> Conversation:
    """The conversation ``conversation_id`` names or, without it, the one ``reference`` names, among the accounts
    ``ctx`` reaches (``lock`` locks its row until the end of the command)."""
    if conversation_id is None:
        conversation_id = _named_id(ctx, reference or "")
    return access.conversation(ctx, conversation_id, lock=lock)


def live_card(row: Conversation):
    """The conversation's customer card, if it is still live: a deleted, merged or erased one counts as none."""
    card = row.customer
    return card if card is not None and card.deleted_at is None else None


def contact_shown(ctx: OperationContext, name: str, address: str) -> str:
    """Who wrote, without a card: their name, else their address, masked to whoever does not see it."""
    return name or (address if sees_contact(ctx) else masked_address(address))


def display_name(ctx: OperationContext, row: Conversation) -> str:
    card = live_card(row)
    return (card.name if card else "") or contact_shown(ctx, row.contact_name, row.contact_address)


def conversation_out(ctx: OperationContext, row: Conversation) -> dict:
    """A conversation as every read and write returns it."""
    card = live_card(row)
    return {
        "id": row.id,
        "account_id": row.account_id,
        "account_address": row.account.address,
        "contact_address": row.contact_address,
        "contact_name": row.contact_name,
        "display_name": display_name(ctx, row),
        "subject": row.subject,
        "customer_id": card.id if card else None,
        "customer_name": card.name if card else "",
        "assigned_to_id": row.assigned_to_id,
        "assigned_to_name": team_name_at(row, "assigned_to"),
        "status": row.status,
        "view": row.view,
        "unread_count": row.unread_count,
        "has_attachments": row.has_attachments,
        "last_message_at": row.last_message_at,
        "last_message_subject": row.last_message_subject,
        "last_message_preview": row.last_message_preview,
        "last_message_direction": row.last_message_direction,
        "last_inbound_at": row.last_inbound_at,
        "awaiting_reply": row.status == Conversation.Status.OPEN
        and row.last_message_direction == Message.Direction.INBOUND,
        "created_at": row.created_at,
    }


def _marks_of_drafts(conversation_ids: list[UUID]) -> dict[UUID, dict]:
    """What the list marks of each of ``conversation_ids``: whose reply is being written in it, and whether an email is
    scheduled in it (``failed`` when one of them could not leave)."""
    marks: dict[UUID, dict] = {}
    rows = Draft.objects.filter(conversation_id__in=conversation_ids, status__in=ACTIVE)
    for row in with_shown_names(rows.select_related("author"), "author"):
        marks[row.conversation_id] = {"draft_author_id": row.author_id, "draft_author_name": team_name_at(row, "author")}
    later = Draft.objects.filter(conversation_id__in=conversation_ids, status__in=LATER)
    # «failed» sorts before «scheduled»: one that could not leave is what the row says.
    for conversation_id, status in later.order_by("status").values_list("conversation_id", "status"):
        marks.setdefault(conversation_id, {}).setdefault("scheduled_state", status)
    return marks


def page(rows: QuerySet, params: PageIn, convert: Callable) -> dict:
    """One page of ``rows`` (already ordered with the id as the tie-break) and how many there are."""
    found = list(rows[params.offset : params.offset + params.limit])
    return {"rows": [convert(row) for row in found], "total": rows.count(), "limit": params.limit, "offset": params.offset}


def _searched(ctx: OperationContext, rows: QuerySet, search: str) -> QuerySet:
    """The conversations whose contact's or card's name, subject or an email's text holds ``search``, and their
    address (or their card's email or phone) for whoever sees the customers' contact details."""
    if not search:
        return rows
    refuse_addresses(ctx, search)
    in_an_email = Exists(
        Message.objects.filter(conversation=OuterRef("pk")).filter(contains_text(search, "text", "subject"))
    )
    live = Q(customer__deleted_at__isnull=True)
    found = (
        contains_text(search, "contact_name", "subject")
        | (contains_text(search, "customer__name") & live)
        | (holds(ctx, normalize(search), through="customer__") & live)
        | Q(in_an_email)
    )
    if sees_contact(ctx):
        found |= Q(contact_key__contains=search.lower())
    return rows.filter(found)


def _assigned(ctx: OperationContext, rows: QuerySet, assigned: str | None) -> QuerySet:
    if assigned == "me":
        return rows.filter(assigned_to_id=actor_id(ctx))
    if assigned == "none":
        return rows.filter(assigned_to__isnull=True)
    return rows.filter(assigned_to_id=UUID(assigned)) if assigned else rows


def _filtered(ctx: OperationContext, rows: QuerySet, params: ConversationListIn) -> QuerySet:
    rows = _assigned(ctx, _searched(ctx, rows, (params.search or "").strip()), params.assigned)
    if params.status:
        rows = rows.filter(status=params.status)
    if params.unread is not None:
        rows = rows.filter(unread_count__gt=0) if params.unread else rows.filter(unread_count=0)
    if params.awaiting_reply is not None:
        rows = rows.filter(AWAITING_REPLY if params.awaiting_reply else ~AWAITING_REPLY)
    if params.customer_id:
        rows = rows.filter(customer_id=params.customer_id, customer__deleted_at__isnull=True)
    if params.received_since:
        since = dt.datetime.combine(params.received_since, dt.time.min, tzinfo=business_zone())
        rows = rows.filter(last_inbound_at__gte=since)
    return rows


def unread_figures(ctx: OperationContext) -> list[dict]:
    """Each account ``ctx`` reaches, in the inbox's order, with its conversations with unread emails per view."""
    accounts = list(access.accounts_of(ctx).values_list("id", flat=True))
    counted = (
        Conversation.objects.filter(account_id__in=accounts, unread_count__gt=0)
        .values("account_id", "view")
        .annotate(count=Count("id"))
    )
    figures = {(row["account_id"], row["view"]): row["count"] for row in counted}
    return [
        {"account_id": pk, "important": figures.get((pk, "important"), 0), "other": figures.get((pk, "other"), 0)}
        for pk in accounts
    ]


@operation(
    "email_inbox.conversation.list",
    kind="query",
    permission="email_inbox.view",
    input=ConversationListIn,
    output=ConversationPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which emails are still awaiting a reply?",
                "show me the unread emails of bookings@",
                "find the email thread about the kitchen quote",
            ),
            "es": (
                "¿qué correos de esta semana siguen sin contestar?",
                "enséñame las conversaciones de correo sin leer",
                "busca el hilo de correo del presupuesto de la cocina",
            ),
        },
        "description": "Lists the email conversations of the accounts one has access to, latest activity first: by "
        "account and view (important or other), searched by contact, subject or text, filtered by status, "
        "assignment, unread, customer card, awaiting a reply or received since a day. To answer one, the person opens "
        "/email_inbox/inbox?conversation=<its id> and you write the reply in its composer there; a new email opens at "
        "/email_inbox/inbox?compose=new.",
    },
)
def list_conversations(ctx: OperationContext, params: ConversationListIn) -> dict:
    """Lists the email conversations of the accounts one has access to, latest activity first, by account and view.

    Searchable by contact, subject or text, and filtered by status, assignment, unread, customer card, awaiting a reply
    or received since a day. Each page also brings the unread conversations of every account, per view.
    """
    rows = access.conversations_of(ctx).filter(view=params.view)
    if params.account_id:
        rows = rows.filter(account=access.account(ctx, params.account_id))
    rows = _filtered(ctx, rows, params).select_related("account", "customer", "assigned_to")
    rows = with_shown_names(rows, "assigned_to")
    ordered = rows.order_by(*list_order("last_message_at", descending=params.order == "newest", nulls_last=True))
    found = page(ordered, params, lambda row: conversation_out(ctx, row))
    marks = _marks_of_drafts([row["id"] for row in found["rows"]])
    found["rows"] = [{**row, **marks.get(row["id"], {})} for row in found["rows"]]
    return {**found, "unread": unread_figures(ctx)}


@operation(
    "email_inbox.conversation.detail",
    kind="query",
    permission="email_inbox.view",
    input=ConversationRefIn,
    output=ConversationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "open the email conversation with Reformas Lema",
                "who has Ana's email and what status is it in?",
                "is the thread about the kitchen quote closed?",
            ),
            "es": (
                "abre la conversación de correo con Reformas Lema",
                "¿quién lleva el correo de Ana y en qué estado está?",
                "¿está cerrado el hilo del presupuesto de la cocina?",
            ),
        },
        "description": "One email conversation, named by its id, its contact, its customer card or its subject: its "
        "account, its customer card, who has it, its status and its view. No tool of yours sends an email: the person "
        "sends it.",
    },
)
def conversation_detail(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """One email conversation, named by its id, its contact, its customer card or its subject: its account, its
    customer card, who has it, its status and its view."""
    return conversation_out(ctx, find_conversation(ctx, data.id, data.conversation))
