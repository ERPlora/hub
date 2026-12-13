"""A customer's device on the chat page, read from the cookie its browser sends, and the conversations it holds: the
only ones its page may read or write in."""

from uuid import UUID

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound

from apps.chat.keys import COOKIE, hash_key
from apps.chat.models import Conversation, Device

NOT_FOUND_CODE = "chat.conversation_not_found"
GONE = _("This conversation no longer exists.")


def device_key(ctx: OperationContext) -> str:
    """The key this browser's cookie carries; empty without a request or a cookie."""
    return ctx.request.COOKIES.get(COOKIE, "") if ctx.request is not None else ""


def device_of(ctx: OperationContext) -> Device | None:
    """The device this browser's cookie names, or ``None``: no cookie, or one the Hub does not know."""
    key = device_key(ctx)
    return Device.objects.filter(key_hash=hash_key(key)).first() if key else None


def held(ctx: OperationContext, conversation_id: UUID, *, lock: bool = False) -> Conversation:
    """The conversation ``conversation_id`` if this browser's device holds it; else not found, saying nothing of
    whether it exists."""
    device = device_of(ctx)
    rows = Conversation.objects.select_for_update(of=("self",)) if lock else Conversation.objects
    found = rows.filter(pk=conversation_id, devices__device=device).first() if device else None
    if found is None:
        raise NotFound(str(GONE), code=NOT_FOUND_CODE)
    return found
