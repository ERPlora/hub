"""The team's side of the chat's conversations: the list, the newest message first, and one conversation, named by the
customer's card or their email. The email only reaches whoever sees the customers' contact details (BASE-F119)."""

from uuid import UUID

from django.db.models import Q, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.chat.models import Conversation
from apps.chat.queries.blocking import with_blocked
from apps.chat.schemas import ConversationRef
from apps.chat.schemas.conversations import ConversationListIn, ConversationOut, ConversationPage
from apps.customer.queries.contact import masked_address, sees_contact
from base.text_search import contains_text

REPLY = "chat.reply"
#: The system's own permission (its reactions and its tasks), which no role holds.
RECEIVE = "chat.receive"
#: A conversation with a message of the customer nobody of the team has read.
UNREAD = Q(unread_since__isnull=False)
#: The answers the team may send in a row until the customer writes again.
REPLIES_IN_A_ROW = 3
NOT_FOUND_CODE = "chat.conversation_not_found"
GONE = _("This conversation no longer exists.")


def find_conversation(conversation_id: UUID, *, lock: bool = False) -> Conversation:
    """The conversation ``conversation_id``, with its card and whether its email is blocked; not found once the
    customer's data was erased."""
    rows = with_blocked(Conversation.objects.select_related("customer"))
    if lock:
        rows = rows.select_for_update(of=("self",))
    found = rows.filter(pk=conversation_id).first()
    if found is None:
        raise NotFound(str(GONE), code=NOT_FOUND_CODE)
    return found


def live_card(row: Conversation):
    """The conversation's customer card, if it is still live: a deleted or merged one counts as none."""
    card = row.customer
    return card if card is not None and card.deleted_at is None else None


def display_name(ctx: OperationContext, row: Conversation) -> str:
    card = live_card(row)
    if card is not None and card.name:
        return card.name
    return row.email if sees_contact(ctx) else masked_address(row.email)


def conversation_out(ctx: OperationContext, row: Conversation) -> dict:
    card = live_card(row)
    return {
        "id": row.id,
        "email": row.email,
        "display_name": display_name(ctx, row),
        "customer_id": card.id if card else None,
        "customer_name": card.name if card else "",
        "status": row.status,
        "unread": row.unread_since is not None,
        "replies_left": max(REPLIES_IN_A_ROW - row.replies_in_a_row, 0),
        "emails": row.unsubscribed_at is None,
        "blocked": row.blocked,
        "started_at": row.started_at,
        "last_message_at": row.last_message_at,
        "last_message_preview": row.last_message_preview,
    }


def _searched(ctx: OperationContext, rows: QuerySet, search: str) -> QuerySet:
    """The conversations whose live card's name holds ``search``, and whose email does for whoever sees it."""
    if not search:
        return rows
    found = contains_text(search, "customer__name") & Q(customer__deleted_at__isnull=True)
    if sees_contact(ctx):
        found |= contains_text(search, "email")
    return rows.filter(found)


def _filtered(ctx: OperationContext, params: ConversationListIn) -> QuerySet:
    rows = _searched(ctx, Conversation.objects.all(), (params.search or "").strip())
    if params.status:
        rows = rows.filter(status=params.status)
    if params.unread is not None:
        rows = rows.filter(UNREAD) if params.unread else rows.exclude(UNREAD)
    return rows


# Not an assistant tool, like every operation of the Chat (see chat.settings.get).
@operation(
    "chat.conversation.list",
    kind="query",
    permission=REPLY,
    input=ConversationListIn,
    output=ConversationPage,
    ai=INTERNAL,
)
def list_conversations(ctx: OperationContext, params: ConversationListIn) -> dict:
    rows = _filtered(ctx, params)
    ordered = with_blocked(rows).select_related("customer").order_by("-last_message_at", "-id")
    found = ordered[params.offset : params.offset + params.limit]
    return {
        "rows": [conversation_out(ctx, row) for row in found],
        "total": rows.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


# Not an assistant tool (see chat.settings.get).
@operation(
    "chat.conversation.get", kind="query", permission=REPLY, input=ConversationRef, output=ConversationOut, ai=INTERNAL
)
def conversation_get(ctx: OperationContext, data: ConversationRef) -> dict:
    return conversation_out(ctx, find_conversation(data.conversation_id))
