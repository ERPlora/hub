"""Whether a conversation's automatic reply is paused, for the person who reads it (WHATSAPP_INBOX-F41)."""

import datetime as dt

from live.context import OperationContext, system_context
from live.errors import OperationError
from live.operations import UnknownOperation, get

from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.events import MESSAGE_RECEIVED
from apps.whatsapp_inbox.models.conversations import Conversation
from apps.whatsapp_inbox.recipes import RECIPES

#: The ready-made automations that answer what the customer writes.
_REPLIES = tuple(f"whatsapp_inbox/{recipe['id']}" for recipe in RECIPES if recipe["trigger"]["event"] == MESSAGE_RECEIVED)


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
