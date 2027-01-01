"""The team's side of the chat's conversations: the list, the newest message first, and one conversation, named by the
customer's card or their email. The email only reaches whoever sees the customers' contact details (BASE-F119)."""

from django.db.models import Q, QuerySet
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import AI, operation

from apps.chat.models import Conversation
from apps.chat.queries.blocking import with_blocked
from apps.chat.schemas import ConversationRefIn
from apps.chat.schemas.conversations import ConversationListIn, ConversationOut, ConversationPage
from apps.customer.queries.contact import masked_address, sees_contact
from base import listing
from base.text_search import contains_text, plain_text

REPLY = "chat.reply"
#: The system's own permission (its reactions and its tasks), which no role holds.
RECEIVE = "chat.receive"
#: A conversation with a message of the customer nobody of the team has read.
UNREAD = Q(unread_since__isnull=False)
#: The answers the team may send in a row until the customer writes again.
REPLIES_IN_A_ROW = 3
NOT_FOUND_CODE = "chat.conversation_not_found"
AMBIGUOUS_CODE = "chat.conversation_ambiguous"
GONE = _("This conversation no longer exists.")
NO_CONVERSATION_MATCHES = _("No conversation of the chat matches “%(said)s”.")
SEVERAL_CONVERSATIONS_MATCH = _("Several conversations of the chat match “%(said)s”: %(matches)s. Say which one.")
#: The conversations a refusal names when several fit.
MAX_NAMED = 5


def find_conversation(ctx: OperationContext, said: ConversationRefIn, *, lock: bool = False) -> Conversation:
    """The conversation ``said`` names, by its id or else by its customer, with its card and whether its email is
    blocked; not found once the customer's data was erased."""
    rows = with_blocked(Conversation.objects.select_related("customer"))
    if lock:
        rows = rows.select_for_update(of=("self",))
    conversation_id = said.conversation_id or _named(ctx, said.conversation or "").pk
    found = rows.filter(pk=conversation_id).first()
    if found is None:
        raise NotFound(str(GONE), code=NOT_FOUND_CODE)
    return found


def _named(ctx: OperationContext, said: str) -> Conversation:
    """The one conversation whose customer's name, or email for whoever sees it, is ``said`` or, when none is, holds
    it."""
    held = list(_searched(ctx, Conversation.objects.select_related("customer"), said).order_by("-last_message_at", "-id"))
    wanted = plain_text(said)
    found = [row for row in held if wanted in _names(ctx, row)] or held
    if not found:
        raise NotFound(NO_CONVERSATION_MATCHES % {"said": said}, code=NOT_FOUND_CODE)
    if len(found) > 1:
        matches = listing.joined((display_name(ctx, row) for row in found[:MAX_NAMED]), ctx.language)
        raise Conflict(SEVERAL_CONVERSATIONS_MATCH % {"said": said, "matches": matches}, code=AMBIGUOUS_CODE)
    return found[0]


def _names(ctx: OperationContext, row: Conversation) -> set[str]:
    card = live_card(row)
    return {plain_text(card.name if card else ""), plain_text(row.email if sees_contact(ctx) else "")}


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


@operation(
    "chat.conversation.list",
    kind="query",
    permission=REPLY,
    input=ConversationListIn,
    output=ConversationPage,
    ai=AI(
        description="Lists the threads the visitors of the business's website have with the team, the latest first: who "
        "each is with, how it ends, open or closed, read or not and blocked or not. Search by the visitor's name or "
        "email; filter by open or closed and by read or not.",
        asks={
            "en": (
                "show me the conversations of the website chat",
                "which website chats are still open?",
                "list the customers of the website chat",
            ),
            "es": (
                "enséñame las conversaciones del chat de la web",
                "¿qué chats de la web siguen abiertos?",
                "¿qué clientes hay en el chat de la web?",
            ),
        },
    ),
)
def list_conversations(ctx: OperationContext, params: ConversationListIn) -> dict:
    """Lists the chat conversations with the website's visitors, newest message first, by pages: who each is with, open
    or closed, unread or not, blocked or not.

    Search by the customer's name or email and filter by status and by unread. One conversation by its customer is
    chat.conversation.get, and its messages chat.message.list."""
    rows = _filtered(ctx, params)
    ordered = with_blocked(rows).select_related("customer").order_by("-last_message_at", "-id")
    found = ordered[params.offset : params.offset + params.limit]
    return {
        "rows": [conversation_out(ctx, row) for row in found],
        "total": rows.count(),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "chat.conversation.get",
    kind="query",
    permission=REPLY,
    input=ConversationRefIn,
    output=ConversationOut,
    ai=AI(
        description="One thread with a visitor of the business's website, by their name or email: open or closed, "
        "read or not, blocked or not, whether they get each answer by email and how many answers the team may "
        "still give until the visitor speaks again.",
        asks={
            "en": (
                "is Noelia's website chat open or closed?",
                "how many more answers can we send Noelia in the website chat?",
            ),
            "es": (
                "¿el chat de la web de Noelia está abierto o cerrado?",
                "¿cuántas respuestas más le podemos mandar a Noelia en el chat de la web?",
            ),
        },
    ),
)
def conversation_get(ctx: OperationContext, data: ConversationRefIn) -> dict:
    """Reads one chat conversation: open or closed, unread or not, blocked or not, and how many answers the team may
    still send.

    It is named by its id or by the customer's name or email. Reading it does not mark it as read
    (chat.conversation.read does); its messages are in chat.message.list."""
    return conversation_out(ctx, find_conversation(ctx, data))
