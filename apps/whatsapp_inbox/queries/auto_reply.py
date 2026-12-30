"""Whether a conversation's automatic reply is paused, for the person who reads it, and which messages of the phone
are nobody's (WHATSAPP_INBOX-F41)."""

import datetime as dt

from live.context import OperationContext, system_context
from live.errors import OperationError
from live.operations import UnknownOperation, get

from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.events import MESSAGE_RECEIVED
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.recipes import RECIPES

#: The ready-made automations that answer what the customer writes.
_REPLIES = tuple(f"whatsapp_inbox/{recipe['id']}" for recipe in RECIPES if recipe["trigger"]["event"] == MESSAGE_RECEIVED)

#: Sooner than this after the customer wrote, nobody has read her message and typed an answer on the phone.
AT_ONCE = dt.timedelta(seconds=15)


def _is_on(ctx: OperationContext, recipe: str) -> bool:
    """Asked as the platform: whoever answers customers may hold no right over Automations."""
    try:
        op = get("flow.recipe.automation")
        return op(system_context(ctx.scope), op.input(recipe=recipe)).enabled
    except (UnknownOperation, OperationError):
        return False


def paused_until(ctx: OperationContext, row: Conversation) -> dt.datetime | None:
    """Until when the automatic reply is paused in ``row``; ``None`` when it is not, or the business has none on."""
    if not row.auto_reply_paused(clock.now()) or not any(_is_on(ctx, recipe) for recipe in _REPLIES):
        return None
    return row.auto_reply_paused_until


def left_at_once(message: Message) -> bool:
    """Whether ``message`` of the phone is taken for the away or greeting message its app sends by itself. Meta's echo
    does not tell it from one a person wrote: only how soon it follows the customer's does."""
    return (
        message.origin == Message.Origin.PHONE_APP
        and Message.objects.filter(
            conversation_id=message.conversation_id,
            direction=Message.Direction.INBOUND,
            source=Message.Source.LIVE,
            sent_at__range=(message.sent_at - AT_ONCE, message.sent_at),
        )
        .exclude(kind="reaction")
        .exists()
    )
