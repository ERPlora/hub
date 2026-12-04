"""Chat's reads: its settings and the bell's count for the team, and the public page's own reads for its visitor.

A conversation's messages are the Email inbox's: the page reads them through the inbox's transcript, as the platform,
once the key it holds names a chat conversation of this business.
"""

import base64
import hashlib
import hmac
from uuid import UUID

from django.conf import settings as django_settings
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, system_context
from live.errors import NotFound
from live.operations import INTERNAL, get, operation

from apps.chat.models import Conversation, Settings
from apps.chat.schemas import (
    ClosedCountOut,
    NoIn,
    PublicMessagesIn,
    PublicMessagesOut,
    PublicPageOut,
    SettingsOut,
)
from base.operations import business_name, privacy_policy_url
from base.public_home import website_enabled
from base.qr import public_url
from base.queries.business_logo import logo_url

MANAGE = "chat.manage"
PUBLIC = "chat.public"
TRANSCRIPT = "email_inbox.conversation.transcript"
NOT_FOUND_CODE = "chat.conversation_not_found"
NOT_FOUND = _("This link no longer opens any conversation. You can start another.")
AUTHORS = {"inbound": "customer", "outbound": "agent"}


def hash_key(key: str) -> str:
    """What is kept of a conversation's key: its SHA-256, never the key."""
    return hashlib.sha256(key.encode()).hexdigest()


def key_for(client_key: UUID) -> str:
    """The key of the conversation the message ``client_key`` starts: the same for a retry of that message, which
    gets its conversation's key again although only its hash is kept, and unguessable without the Hub's secret."""
    signed = hmac.new(django_settings.SECRET_KEY.encode(), f"chat:{client_key}".encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(signed).decode().rstrip("=")


def settings_row(lock: bool = False) -> Settings | None:
    rows = Settings.objects.select_related("account")
    return (rows.select_for_update(of=("self",)) if lock else rows).first()


def find_conversation(key: str) -> Conversation:
    """The chat conversation ``key`` opens in this business, or not found, saying nothing of anybody."""
    found = Conversation.objects.select_related("inbox_conversation").filter(token_hash=hash_key(key)).first()
    if found is None:
        raise NotFound(str(NOT_FOUND), code=NOT_FOUND_CODE)
    return found


def page_url(ctx: OperationContext) -> str:
    """The chat page's address: ``/p/<slug>/chat`` on the hub's public address."""
    slug = ctx.scope.key
    return f"{public_url(slug, ctx.request)}p/{slug}/chat"


def settings_out(ctx: OperationContext, row: Settings | None) -> dict:
    account = row.account if row else None
    return {
        "account_id": account.id if account else None,
        "account_address": account.address if account else "",
        "open": account is not None,
        "page_url": page_url(ctx),
        "website_button": row.website_button if row else True,
    }


def public_message(message) -> dict:
    """An inbox transcript's message as the chat shows it: the customer's or the business's."""
    return {
        "id": message.id,
        "author": AUTHORS[message.direction],
        "author_name": message.author_name,
        "text": message.text,
        "created_at": message.created_at,
        "attachments": [file.model_dump(include={"id", "name", "content_type", "size"}) for file in message.attachments],
    }


@operation(
    "chat.settings.get",
    kind="query",
    permission=MANAGE,
    input=NoIn,
    output=SettingsOut,
    ai={
        "description": "Reads the chat's settings: the Email inbox account it uses (none: closed to customers), the "
        "chat page's address for its link and QR code, and whether the website shows the chat's button.",
        "asks": {
            "en": (
                "what's the link of our chat page?",
                "which email account does the customers' chat use?",
            ),
            "es": (
                "pásame el enlace de la página del chat",
                "¿qué cuenta de correo usa el chat de los clientes?",
            ),
        },
    },
)
def settings_get(ctx: OperationContext, data: NoIn) -> dict:
    return settings_out(ctx, settings_row())


@operation(
    "chat.page.closed_count",
    kind="query",
    permission=MANAGE,
    input=NoIn,
    output=ClosedCountOut,
    ai={
        "description": "Says whether customers can write on the chat page right now: 0 when they can, 1 while the "
        "chat has no Email inbox account.",
        "asks": {
            "en": (
                "can customers write to us on the chat right now?",
                "is the customers' chat working?",
            ),
            "es": (
                "¿los clientes pueden escribirnos por el chat ahora?",
                "¿funciona el chat de los clientes?",
            ),
        },
    },
)
def closed_count(ctx: OperationContext, data: NoIn) -> dict:
    row = settings_row()
    return {"count": 0 if row and row.account_id else 1}


# Not an assistant tool: the chat page's read, for its visitor, and the website's, for its button.
@operation("chat.public.page", kind="query", permission=PUBLIC, input=NoIn, output=PublicPageOut, ai=INTERNAL)
def public_page(ctx: OperationContext, data: NoIn) -> dict:
    row = settings_row()
    is_open = bool(row and row.account_id)
    published = ctx.request is not None and website_enabled(ctx.request)
    return {
        "business_name": business_name(ctx.scope),
        "logo_url": logo_url(ctx.scope),
        "privacy_policy_url": privacy_policy_url(),
        "open": is_open,
        "website_button": is_open and row.website_button,
        "website_url": "/" if published else "",
    }


# Not an assistant tool: the chat page's read of its visitor's conversation.
@operation(
    "chat.public.messages",
    kind="query",
    permission=PUBLIC,
    input=PublicMessagesIn,
    output=PublicMessagesOut,
    ai=INTERNAL,
)
def public_messages(ctx: OperationContext, data: PublicMessagesIn) -> dict:
    conversation = find_conversation(data.key)
    transcript = get(TRANSCRIPT)
    asked = {"conversation_id": conversation.inbox_conversation_id, "before": data.before, "limit": data.limit}
    page = transcript(system_context(ctx.scope), transcript.input.model_validate(asked))
    return {"messages": [public_message(message) for message in page.messages], "has_more": page.has_more}
