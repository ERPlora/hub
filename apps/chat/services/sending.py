"""A customer's message from the chat page. The first, with their email, starts a conversation joined to the only card of
Clients with that email and gives its key, which the page keeps; the next ones carry it, go in that conversation and
reopen it. Its files go to the business's file store, within the plan's space. A blocked email writes nothing."""

import base64
import hashlib
import hmac

from django.conf import settings as django_settings
from django.core.files.base import ContentFile
from django.core.files.storage import storages
from django.db import IntegrityError
from django.utils import translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, InvalidPayload, OperationError
from live.operations import INTERNAL, atomic, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.keys import hash_key, key_for
from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.attachments import FOLDER, stored
from apps.chat.queries.blocking import BLOCKED_CODE, CANNOT_WRITE, is_blocked
from apps.chat.queries.messages import message_out, preview
from apps.chat.queries.public import PUBLIC, by_key
from apps.chat.queries.settings import is_open, settings_row
from apps.chat.schemas.messages import FileIn
from apps.chat.schemas.public import PublicSendIn, PublicSentOut
from apps.customer.services.writes import lock_card_with_email
from base import throttle
from base.files.store import STORE_ERRORS
from base.operations import business_name
from base.queries.files import refuse_past_the_plans_space

#: The languages the chat page speaks; any other browser's conversation is in English.
LANGUAGES = ("en", "es")
#: Messages one connection may send in ``VISITOR_WINDOW`` seconds, conversations it may start in an hour, and the
#: messages the whole business takes in an hour.
VISITOR_MESSAGES = 20
VISITOR_WINDOW = 10 * 60
VISITOR_CONVERSATIONS = 3
BUSINESS_MESSAGES = 300
HOUR = 60 * 60

CLOSED = _("This chat is not available.")
EMAIL_REQUIRED = _("Enter your email.")
NO_ROOM = _("This chat cannot take files right now. Send the message without them.")
NOT_KEPT = _("The message could not be sent. What you wrote is still here: try again.")
TOO_MANY = _("You have sent many messages in a row. Wait a few minutes and try again.")
BUSY = _("%(business)s is receiving many messages right now. Try again in a few minutes.")
THIS_BUSINESS = _("This business")


# Not an assistant tool: the chat page's write, for its visitor.
@operation("chat.public.send", kind="command", permission=PUBLIC, input=PublicSendIn, output=PublicSentOut, ai=INTERNAL)
def public_send(ctx: OperationContext, data: PublicSendIn) -> dict:
    with translation.override(ctx.language):
        already = Message.objects.filter(client_key=data.client_key).first()
        if already is not None:
            return _again(already)
        if not is_open(settings_row()):
            raise Conflict(str(CLOSED), code="chat.closed")
        conversation = by_key(data.key, lock=True) if data.key else None
        if conversation is None and not data.email:
            raise InvalidPayload(str(EMAIL_REQUIRED), fields={"email": str(EMAIL_REQUIRED)})
        _refuse_blocked(conversation, data.email)
        _count(ctx, starts=conversation is None)
        files = _within_the_space(ctx, data.attachments)
        try:
            with atomic():
                return _keep(ctx, conversation, data, files)
        except IntegrityError:
            # The same key at the same moment: the other call kept it.
            return _again(Message.objects.get(client_key=data.client_key))


def _refuse_blocked(conversation: Conversation | None, email: str) -> None:
    """Refuses a message of a blocked conversation, and the first one of a new conversation with a blocked email, said
    under its field."""
    if not is_blocked(conversation.email if conversation else email):
        return
    message = str(CANNOT_WRITE)
    fields = None if conversation else {"email": message}
    raise OperationError(message, code=BLOCKED_CODE, status=403, fields=fields)


def _again(message: Message) -> dict:
    """A message already kept, given again to whoever sends it again, with its conversation's key, as the first
    answer, lost on its way, would have given it."""
    return {"key": key_for(message.conversation_id), "message": message_out(message)}


def _keep(ctx: OperationContext, conversation: Conversation | None, data: PublicSendIn, files: list) -> dict:
    started = conversation is None
    if started:
        conversation = _start(ctx, data.email)
    message = Message.objects.create(
        conversation=conversation, author=Message.Author.CUSTOMER, text=data.text, client_key=data.client_key
    )
    for file, content in files:
        keep_file(ctx, message, file, content)
    _received(conversation, message, [file.name for file, _content in files])
    if started:
        record_event(ctx, events.CONVERSATION_STARTED, {"id": str(conversation.id)})
    record_event(ctx, events.MESSAGE_RECEIVED, {"id": str(message.id), "conversation_id": str(conversation.id)})
    return {"key": key_for(conversation.id), "message": message_out(message)}


def _start(ctx: OperationContext, email: str) -> Conversation:
    language = ctx.language if ctx.language in LANGUAGES else LANGUAGES[0]
    conversation = Conversation(email=email, language=language, customer_id=lock_card_with_email(email))
    conversation.token_hash = hash_key(key_for(conversation.id))
    conversation.save(force_insert=True)
    return conversation


def _received(conversation: Conversation, message: Message, names: list[str]) -> None:
    """A message of the customer: the conversation is open again, unread since its first message nobody read, and the
    team may answer it 3 times in a row again."""
    conversation.status = Conversation.Status.OPEN
    conversation.last_message_at = message.created_at
    conversation.last_message_preview = preview(message.text, names)
    conversation.unread_since = conversation.unread_since or message.created_at
    conversation.replies_in_a_row = 0
    conversation.save()


def _within_the_space(ctx: OperationContext, files: list[FileIn]) -> list[tuple[FileIn, bytes]]:
    """The files decoded, refused with the chat's own words when they do not fit the plan's space: the customer is
    told nothing of the business's plan."""
    decoded = [(file, base64.b64decode(file.data)) for file in files]
    size = sum(len(content) for _file, content in decoded)
    if size:
        try:
            refuse_past_the_plans_space(ctx, storages["hub_files"], size)
        except Conflict:
            raise InvalidPayload(str(NO_ROOM), fields={"attachments": str(NO_ROOM)}) from None
    return decoded


def keep_file(ctx: OperationContext, message: Message, file: FileIn, content: bytes) -> None:
    attachment = Attachment(message=message, name=file.name, content_type=file.content_type, size=len(content))
    attachment.file_key = f"{FOLDER}{attachment.id}"
    attachment.save(force_insert=True)
    try:
        storages["hub_files"].save(stored(ctx, attachment.file_key), ContentFile(content))
    except STORE_ERRORS:
        raise OperationError(str(NOT_KEPT), code="chat.file_not_kept", status=503) from None


def _visitor(ctx: OperationContext) -> str:
    """A fingerprint of the connection that writes (HMAC of its address with the Hub's secret): the limits count it,
    its address is never kept."""
    address = throttle.client_key(ctx.request) if ctx.request is not None else f"actor:{ctx.actor}"
    return hmac.new(django_settings.SECRET_KEY.encode(), address.encode(), hashlib.sha256).hexdigest()


def _count(ctx: OperationContext, starts: bool) -> None:
    """One more message of this connection and of the business, refused past their limits."""
    business = ctx.scope.key
    connection = f"chat:{business}:{_visitor(ctx)}"
    within = throttle.allow(f"{connection}:messages", limit=VISITOR_MESSAGES, window=VISITOR_WINDOW)
    if starts:
        within = throttle.allow(f"{connection}:conversations", limit=VISITOR_CONVERSATIONS, window=HOUR) and within
    if not within:
        raise OperationError(str(TOO_MANY), code="chat.too_many_messages", status=429)
    if not throttle.allow(f"chat:{business}:messages", limit=BUSINESS_MESSAGES, window=HOUR):
        name = business_name(ctx.scope) or str(THIS_BUSINESS)
        raise OperationError(str(BUSY) % {"business": name}, code="chat.busy", status=429)
