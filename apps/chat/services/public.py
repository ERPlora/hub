"""The chat page's other writes: an email's link that gives a device its conversation, and what the page showed of the
business's answers, so that they do not go by email."""

from django.utils import timezone, translation
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound
from live.operations import INTERNAL, operation

from apps.chat.keys import hash_key
from apps.chat.models import Conversation
from apps.chat.queries.devices import NOT_FOUND_CODE, held
from apps.chat.queries.public import PUBLIC
from apps.chat.schemas.public import PublicOpenIn, PublicOpenOut, PublicReadIn, PublicReadOut
from apps.chat.services.devices import hold, remembered

LINK_GONE = _("This link no longer opens any conversation. You can start another.")


# Not an assistant tool: the link of an email the chat sent, opened on any device, which holds its conversation from now
# on.
@operation("chat.public.open", kind="command", permission=PUBLIC, input=PublicOpenIn, output=PublicOpenOut, ai=INTERNAL)
def public_open(ctx: OperationContext, data: PublicOpenIn) -> dict:
    conversation = Conversation.objects.filter(token_hash=hash_key(data.key)).first()
    if conversation is None:
        with translation.override(ctx.language):
            raise NotFound(str(LINK_GONE), code=NOT_FOUND_CODE)
    hold(remembered(ctx), conversation)
    return {"conversation_id": conversation.id}


# Not an assistant tool: the newest answer the page showed in sight, which no email has to carry any more.
@operation("chat.public.read", kind="command", permission=PUBLIC, input=PublicReadIn, output=PublicReadOut, ai=INTERNAL)
def public_read(ctx: OperationContext, data: PublicReadIn) -> dict:
    with translation.override(ctx.language):
        conversation = held(ctx, data.conversation_id, lock=True)
    # Nothing is written after now: a page's clock ahead would hide the next answers from the customer's email.
    until = min(data.until, timezone.now())
    if conversation.customer_seen_at is None or until > conversation.customer_seen_at:
        conversation.customer_seen_at = until
        conversation.save(update_fields=["customer_seen_at", "updated_at"])
    return {"seen_until": conversation.customer_seen_at}
