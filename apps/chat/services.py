"""Chat's writes: its settings, and what its public page sends.

A customer's message is the Email inbox's: Chat checks the page is open and the limits, and hands the message to the
inbox's ``email_inbox.message.receive`` as the platform, which keeps it in the chat's conversation and leaves it in the
mailbox. Chat keeps only the hash of each conversation's key.
"""

import hashlib
import hmac

from django.conf import settings as django_settings
from django.utils import translation
from django.utils.translation import gettext
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext, system_context
from live.errors import Conflict, InvalidPayload, OperationError
from live.operations import INTERNAL, get, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import Conversation, Settings
from apps.chat.queries import (
    MANAGE,
    PUBLIC,
    find_conversation,
    hash_key,
    key_for,
    page_url,
    settings_out,
    settings_row,
)
from apps.chat.schemas import (
    PublicAttachmentIn,
    PublicAttachmentOut,
    PublicSendIn,
    PublicSentOut,
    SettingsIn,
    SettingsOut,
)
from apps.email_inbox.models import Account, Message
from base import outbound, throttle
from base.operations import business_name

RECEIVE = "email_inbox.message.receive"
SET_CHAT = "email_inbox.account.set_chat"
FETCH = "email_inbox.attachment.fetch"
#: The languages the chat page speaks; any other browser gets English.
LANGUAGES = ("en", "es")

#: Messages one device may send in ``VISITOR_WINDOW`` seconds, conversations it may start in an hour, and the messages
#: the whole business takes in an hour.
VISITOR_MESSAGES = 20
VISITOR_WINDOW = 10 * 60
VISITOR_CONVERSATIONS = 3
BUSINESS_MESSAGES = 300
HOUR = 60 * 60

ACCOUNT_GONE = _("That account is no longer connected in the Email inbox.")
CLOSED = _("This chat is not available.")
NAME_REQUIRED = _("Enter your name.")
EMAIL_REQUIRED = _("Enter your email.")
TOO_MANY = _("You have sent many messages in a row. Wait a few minutes and try again.")
BUSY = _("%(business)s is receiving many messages right now. Try again in a few minutes.")
THIS_BUSINESS = _("This business")


@operation(
    "chat.settings.update",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission=MANAGE,
    input=SettingsIn,
    output=SettingsOut,
    ai={
        "description": "Changes the chat's settings, only in what is sent: the connected Email inbox account the chat "
        "uses (by its address; it opens the chat to customers and goes first in the inbox) and whether the published "
        "website shows the chat's button.",
        "risk": "normal",
        "asks": {
            "en": (
                "use info@ as the email of the customers' chat",
                "hide the chat button on our website",
            ),
            "es": (
                "que el chat de los clientes use la cuenta citas@",
                "quita el botón del chat de la página web",
            ),
        },
    },
)
def settings_update(ctx: OperationContext, data: SettingsIn) -> dict:
    row = settings_row(lock=True) or Settings.objects.create()
    changed = _account_changed(ctx, row, data) | _button_changed(row, data)
    if changed:
        row.updated_by = str(ctx.actor or "")
        row.save()
        record_event(ctx, events.SETTINGS_UPDATED, {"id": str(row.id)})
    return settings_out(ctx, row)


def _account_changed(ctx: OperationContext, row: Settings, data: SettingsIn) -> bool:
    if data.account is None:
        return False
    account = Account.objects.filter(address__iexact=data.account).first()
    if account is None:
        raise Conflict(str(ACCOUNT_GONE), code="chat.account_gone")
    if account.id == row.account_id:
        return False
    mark = get(SET_CHAT)
    mark(ctx, mark.input.model_validate({"account_id": account.id}))
    row.account = account
    return True


def _button_changed(row: Settings, data: SettingsIn) -> bool:
    if data.website_button is None or data.website_button == row.website_button:
        return False
    row.website_button = data.website_button
    return True


# Not an assistant tool: the chat page's write, for its visitor.
@operation("chat.public.send", kind="command", permission=PUBLIC, input=PublicSendIn, output=PublicSentOut, ai=INTERNAL)
def public_send(ctx: OperationContext, data: PublicSendIn) -> dict:
    row = settings_row()
    if row is None or row.account_id is None:
        raise Conflict(str(CLOSED), code="chat.closed")
    _count(ctx, starts=not data.key)
    if data.key:
        return _next_message(ctx, data)
    return _first_message(ctx, row.account, data)


def _first_message(ctx: OperationContext, account: Account, data: PublicSendIn) -> dict:
    missing = {"name": str(NAME_REQUIRED)} if not data.name else {}
    missing |= {"email": str(EMAIL_REQUIRED)} if not data.email else {}
    if missing:
        raise InvalidPayload(next(iter(missing.values())), code="invalid_payload", fields=missing)
    key = key_for(data.client_key)
    language = ctx.language if ctx.language in LANGUAGES else LANGUAGES[0]
    with translation.override(language):
        subject = _subject(ctx)
        footer = gettext("Continue in the chat: %(link)s") % {"link": f"{page_url(ctx)}#{key}"}
    kept = _receive(ctx, account.id, None, data, subject=subject, reply_footer=footer)
    chat, started = Conversation.objects.get_or_create(
        inbox_conversation_id=kept.conversation_id, defaults={"token_hash": hash_key(key), "language": language}
    )
    if started:
        payload = {"id": str(chat.id), "conversation_id": str(kept.conversation_id)}
        record_event(ctx, events.CONVERSATION_STARTED, payload)
    return {"key": key, "message": _sent(kept.message_id)}


def _next_message(ctx: OperationContext, data: PublicSendIn) -> dict:
    chat = find_conversation(data.key)
    inbox = chat.inbox_conversation
    named = data.model_copy(update={"name": inbox.contact_name, "email": inbox.contact_address})
    kept = _receive(ctx, inbox.account_id, inbox.id, named)
    return {"key": data.key, "message": _sent(kept.message_id)}


def _subject(ctx: OperationContext) -> str:
    name = business_name(ctx.scope)
    return gettext("Chat with %(business)s") % {"business": name} if name else gettext("Chat")


def _receive(ctx: OperationContext, account_id, conversation_id, data: PublicSendIn, **first):
    receive = get(RECEIVE)
    payload = {
        "account_id": account_id,
        "conversation_id": conversation_id,
        "from_name": data.name,
        "from_address": data.email,
        "text": data.text,
        "attachments": [file.model_dump() for file in data.attachments],
        "client_key": data.client_key,
        **first,
    }
    return receive(system_context(ctx.scope), receive.input.model_validate(payload))


def _sent(message_id) -> dict:
    """The message just kept, as the chat shows it to whoever wrote it."""
    message = Message.objects.get(pk=message_id)
    files = [{key: file.get(key) for key in ("id", "name", "content_type", "size")} for file in message.attachments]
    return {
        "id": message.id,
        "author": "customer",
        "author_name": message.from_name,
        "text": message.text,
        "created_at": message.sent_at,
        "attachments": files,
    }


def _visitor(ctx: OperationContext) -> str:
    """A fingerprint of the device that writes (HMAC of its address with the Hub's secret): the limits count it, its
    address is never kept."""
    address = throttle.client_key(ctx.request) if ctx.request is not None else f"actor:{ctx.actor}"
    return hmac.new(django_settings.SECRET_KEY.encode(), address.encode(), hashlib.sha256).hexdigest()


def _count(ctx: OperationContext, starts: bool) -> None:
    """One more message of this device and of the business, refused past their limits."""
    business = ctx.scope.key
    device = f"chat:{business}:{_visitor(ctx)}"
    within = throttle.allow(f"{device}:messages", limit=VISITOR_MESSAGES, window=VISITOR_WINDOW)
    if starts:
        within = throttle.allow(f"{device}:conversations", limit=VISITOR_CONVERSATIONS, window=HOUR) and within
    if not within:
        raise OperationError(str(TOO_MANY), code="chat.too_many_messages", status=429)
    if not throttle.allow(f"chat:{business}:messages", limit=BUSINESS_MESSAGES, window=HOUR):
        name = business_name(ctx.scope) or str(THIS_BUSINESS)
        raise OperationError(str(BUSY) % {"business": name}, code="chat.busy", status=429)


# Not an assistant tool: a file of the visitor's conversation, brought for the chat page.
@operation(
    "chat.public.attachment",
    kind="command",
    permission=PUBLIC,
    input=PublicAttachmentIn,
    output=PublicAttachmentOut,
    ai=INTERNAL,
    # It waits on the mailbox: no transaction holds the business's database meanwhile.
    database=False,
)
def public_attachment(ctx: OperationContext, data: PublicAttachmentIn) -> dict:
    conversation_id = outbound.apart(_inbox_conversation_of, data.key)
    fetch = get(FETCH)
    asked = {"conversation_id": conversation_id, "attachment_id": data.attachment_id}
    return fetch(system_context(ctx.scope), fetch.input.model_validate(asked)).model_dump()


def _inbox_conversation_of(key: str):
    return find_conversation(key).inbox_conversation_id
