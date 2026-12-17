"""The chat page's reads, for its visitor, nobody signed in: whose page it is, and the messages of the conversation its
key opens, with whether its customer gets the team's answers by email and whether the team blocked it. The website reads
the page too, for its button. An email alone opens nothing; a key opens a conversation if it is its email's or, until it
is cut, the provisional key of the browser that started it. A cut key gets what a key that never opened anything gets.
Only the email's key says whether its customer gets the emails."""

from django.db.models import Q, Value
from django.db.models.functions import Lower, Trim
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.chat.keys import hash_key, is_email_key, normalized
from apps.chat.models import Conversation
from apps.chat.queries.blocking import is_blocked
from apps.chat.queries.conversations import NOT_FOUND_CODE
from apps.chat.queries.messages import messages_page
from apps.chat.queries.settings import is_open, settings_row
from apps.chat.schemas import NoIn
from apps.chat.schemas.public import PublicMessagesIn, PublicMessagesOut, PublicPageOut
from base import custom_domains
from base.operations import business_name, privacy_policy_url
from base.public_home import website_enabled
from base.queries.business_logo import logo_url

PUBLIC = "chat.public"
LINK_GONE = _("This link no longer opens any conversation. You can start another.")


def opened_by(key: str, through: str = "") -> Q:
    """The conversations ``key`` opens, reached from another model ``through`` its relation (``"conversation__"``)."""
    hashed = hash_key(key)
    return Q(**{f"{through}token_hash": hashed}) | Q(**{f"{through}provisional_hash": hashed})


def by_key(key: str, *, lock: bool = False) -> Conversation:
    """The conversation ``key`` opens in this business; else not found, saying nothing of anybody."""
    rows = Conversation.objects.select_for_update(of=("self",)) if lock else Conversation.objects
    found = rows.filter(opened_by(key)).first()
    if found is None:
        raise NotFound(str(LINK_GONE), code=NOT_FOUND_CODE)
    return found


def by_email_key(key: str, *, lock: bool = False) -> Conversation:
    """The conversation whose emails carry ``key``; a provisional key opens nothing here, as a key that never did."""
    found = by_key(key, lock=lock)
    if not is_email_key(key, found):
        raise NotFound(str(LINK_GONE), code=NOT_FOUND_CODE)
    return found


def of_email(email: str, *, lock: bool = False) -> Conversation | None:
    """The one conversation of ``email`` in this business, compared by the expression of its unique constraint, so that
    it finds whatever that constraint would refuse to start again; none yet."""
    rows = Conversation.objects.select_for_update(of=("self",)) if lock else Conversation.objects
    return rows.alias(address=Lower(Trim("email"))).filter(address=Lower(Trim(Value(normalized(email))))).first()


# Not an assistant tool: the chat page's read, for its visitor, and the website's, for its button.
@operation("chat.public.page", kind="query", permission=PUBLIC, input=NoIn, output=PublicPageOut, ai=INTERNAL)
def public_page(ctx: OperationContext, data: NoIn) -> dict:
    row = settings_row()
    opened = is_open(row)
    return {
        "business_name": business_name(ctx.scope),
        "logo_url": logo_url(ctx.scope),
        "privacy_policy_url": privacy_policy_url(),
        "open": opened,
        "website_button": opened and row is not None and row.website_button,
        "website_url": website_url(ctx.request),
    }


def website_url(request) -> str:
    """Where the business's published website is: its own domain while the door opens it there, else the root of this
    address; empty without one."""
    if request is None or not website_enabled(request):
        return ""
    domain = custom_domains.served_on(request.hub)
    return f"https://{domain}/" if domain else "/"


# Not an assistant tool: the messages of the conversation the page's key opens, read again every few seconds.
@operation(
    "chat.public.messages",
    kind="query",
    permission=PUBLIC,
    input=PublicMessagesIn,
    output=PublicMessagesOut,
    ai=INTERNAL,
)
def public_messages(ctx: OperationContext, data: PublicMessagesIn) -> dict:
    with translation.override(ctx.language):
        conversation = by_key(data.key)
    # The messages are read with the key's condition, in a statement of their own: a cut committed since the line above
    # shows none of what was written with it.
    return {
        **messages_page(conversation, data.before, data.limit, opened_by(data.key, "conversation__")),
        "emails": conversation.unsubscribed_at is None if is_email_key(data.key, conversation) else None,
        "blocked": is_blocked(conversation.email),
    }
