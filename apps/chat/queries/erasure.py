"""When a conversation goes a year after its last message (CHAT-F23): the ``pending`` its task declares in ``apps.py``."""

import datetime as dt

from django.db.models import Min, QuerySet
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.models import Conversation
from apps.chat.queries.conversations import RECEIVE
from apps.chat.schemas import NoIn
from base.schemas.scheduler import PendingOut

#: How long a conversation is kept after its last message.
KEEP = dt.timedelta(days=365)


def expired(now: dt.datetime) -> QuerySet[Conversation]:
    """The conversations whose last message turned 365 days old by ``now``."""
    return Conversation.objects.filter(last_message_at__lte=now - KEEP)


# Not an assistant tool: the scheduler asks it.
@operation(
    "chat.conversation.next_expiry", kind="query", permission=RECEIVE, input=NoIn, output=PendingOut, ai=INTERNAL
)
def next_expiry(ctx: OperationContext, data: NoIn) -> dict:
    """When the oldest conversation turns 365 days since its last message (``chat.conversation.expire``); none without
    conversations."""
    oldest = Conversation.objects.aggregate(at=Min("last_message_at"))["at"]
    return {"at": None if oldest is None else oldest + KEEP}
