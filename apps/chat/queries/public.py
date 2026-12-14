"""The chat page's reads, for its visitor, nobody signed in: whose page it is, this device's conversations and their
messages. The website reads the page too, for its button."""

from django.utils import translation
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.keys import COOKIE, COOKIE_AGE
from apps.chat.models import Conversation
from apps.chat.queries.devices import device_key, device_of, held
from apps.chat.queries.messages import messages_page
from apps.chat.queries.settings import is_open, settings_row
from apps.chat.schemas import NoIn
from apps.chat.schemas.messages import MessagesIn, MessagesOut
from apps.chat.schemas.public import PublicConversationsOut, PublicPageOut
from base.operations import business_name, privacy_policy_url
from base.public_door import keep_cookie
from base.public_home import website_enabled
from base.queries.business_logo import logo_url

PUBLIC = "chat.public"
#: The most conversations a device's list shows.
CONVERSATIONS = 50


# Not an assistant tool: the chat page's read, for its visitor, and the website's, for its button.
@operation("chat.public.page", kind="query", permission=PUBLIC, input=NoIn, output=PublicPageOut, ai=INTERNAL)
def public_page(ctx: OperationContext, data: NoIn) -> dict:
    row = settings_row()
    opened = is_open(row)
    published = ctx.request is not None and website_enabled(ctx.request)
    return {
        "business_name": business_name(ctx.scope),
        "logo_url": logo_url(ctx.scope),
        "privacy_policy_url": privacy_policy_url(),
        "open": opened,
        "website_button": opened and (row is None or row.website_button),
        "website_url": "/" if published else "",
    }


# Not an assistant tool: the conversations of the device the page is open on; each visit remembers it six months more.
@operation(
    "chat.public.conversations",
    kind="query",
    permission=PUBLIC,
    input=NoIn,
    output=PublicConversationsOut,
    ai=INTERNAL,
)
def public_conversations(ctx: OperationContext, data: NoIn) -> dict:
    device = device_of(ctx)
    if device is None:
        return {"conversations": []}
    keep_cookie(ctx.request, COOKIE, device_key(ctx), COOKIE_AGE)
    rows = Conversation.objects.filter(devices__device=device).order_by("-last_message_at", "-id")[:CONVERSATIONS]
    return {
        "conversations": [
            {
                "id": row.id,
                "started_at": row.started_at,
                "last_message_at": row.last_message_at,
                "last_message_preview": row.last_message_preview,
            }
            for row in rows
        ]
    }


# Not an assistant tool: the messages of a conversation of this device, read again every few seconds by its page.
@operation(
    "chat.public.messages",
    kind="query",
    permission=PUBLIC,
    input=MessagesIn,
    output=MessagesOut,
    ai=INTERNAL,
)
def public_messages(ctx: OperationContext, data: MessagesIn) -> dict:
    with translation.override(ctx.language):
        conversation = held(ctx, data.conversation_id)
    return messages_page(conversation, data.before, data.limit)
