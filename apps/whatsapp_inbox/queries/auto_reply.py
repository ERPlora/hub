"""Whether a conversation's automatic reply is paused, for the person who reads it, and which messages of the phone
are nobody's (WHATSAPP_INBOX-F41)."""

import datetime as dt

from live.context import OperationContext

from apps.agent import acting
from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.models.conversations import Conversation, Message
from apps.whatsapp_inbox.queries.settings import answers_by_itself

#: Sooner than this after the customer wrote, nobody has read her message and typed an answer on the phone.
AT_ONCE = dt.timedelta(seconds=15)


def paused_until(ctx: OperationContext, row: Conversation) -> dt.datetime | None:
    """Until when the agent keeps quiet in ``row``; ``None`` when it does not, or it answers nobody: the business has it
    off, or has no agent here."""
    if row.auto_reply_paused(clock.now()) and answers_by_itself() and acting.works_in(ctx.scope, "whatsapp_inbox"):
        return row.auto_reply_paused_until
    return None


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
