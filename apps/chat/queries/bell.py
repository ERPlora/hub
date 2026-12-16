"""What the team hears of the chat: how many conversations have something unread, for the bell, and the customers'
latest unread messages, for the device's notices and the ring of every open Hub."""

import datetime as dt

from django.db.models import OuterRef, Prefetch, Subquery
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.chat.models import Attachment, Conversation, Message
from apps.chat.queries.conversations import REPLY, UNREAD, display_name
from apps.chat.queries.messages import preview
from apps.chat.schemas import NoIn
from apps.chat.schemas.conversations import NoticesIn, NoticesOut, UnreadCountOut

#: How far back the device's notices go when nobody says (the shell tells each one once, as it comes).
NOTICES_WINDOW = dt.timedelta(hours=24)


# Not an assistant tool (see chat.settings.get).
@operation(
    "chat.conversation.count_unread", kind="query", permission=REPLY, input=NoIn, output=UnreadCountOut, ai=INTERNAL
)
def count_unread(ctx: OperationContext, data: NoIn) -> dict:
    return {"count": Conversation.objects.filter(UNREAD).count()}


# Not an assistant tool (see chat.settings.get).
@operation("chat.conversation.notices", kind="query", permission=REPLY, input=NoticesIn, output=NoticesOut, ai=INTERNAL)
def notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """Each unread conversation whose customer wrote since ``data.since``, by their last message: the device tells each
    (conversation, message instant) once, so a customer writing again is told again, and an answer of the team is not."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    last = Message.objects.filter(conversation=OuterRef("pk"), author=Message.Author.CUSTOMER).order_by("-created_at", "-id")
    rows = list(
        Conversation.objects.filter(UNREAD)
        .annotate(last_id=Subquery(last.values("id")[:1]), at=Subquery(last.values("created_at")[:1]))
        .filter(at__gte=since)
        .select_related("customer")
        .order_by("-at", "-id")[: data.limit]
    )
    files = Prefetch("attachments", queryset=Attachment.objects.order_by("id"))
    said = Message.objects.filter(pk__in=[row.last_id for row in rows]).prefetch_related(files).in_bulk()
    return {
        "rows": [
            {
                "id": row.id,
                "at": row.at,
                "display_name": display_name(ctx, row),
                "last_message_preview": _preview(said[row.last_id]),
            }
            for row in rows
        ]
    }


def _preview(message: Message) -> str:
    return preview(message.text, [file.name for file in message.attachments.all()])
