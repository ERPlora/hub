"""What the inbox tells a person, for the bell and the device: the customer emails waiting for an answer
(EMAIL_INBOX-F05) and what somebody else assigned to them (F15). Only «Important» (newsletters and notices tell
nobody) and only the accounts the person sees; a new email of an assigned conversation is told only to whoever has it."""

from django.db.models import QuerySet
from django.db.models.functions import Coalesce
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.email_inbox.models import Conversation, View
from apps.email_inbox.queries import access
from apps.email_inbox.queries.conversations import AWAITING_REPLY, actor_id, display_name
from apps.email_inbox.schemas.notices import AssignedCountOut, AwaitingCountOut, NoticeCountIn, NoticesIn, NoticesOut
from base.inbox_notices import NOTICES_WINDOW, given_by_another, given_since, hears_new_messages


#: When the Hub got the customer's last email; by the email's own date for one kept before that was written down.
ARRIVED = Coalesce("last_inbound_stored_at", "last_inbound_at")


def _important(ctx: OperationContext) -> QuerySet[Conversation]:
    return access.conversations_of(ctx).filter(view=View.IMPORTANT)


def _told(ctx: OperationContext, rows: QuerySet[Conversation], instant: str, limit: int) -> dict:
    """``rows`` as the device tells them, the newest ``instant`` first."""
    found = rows.select_related("customer").order_by(f"-{instant}", "-id")[:limit]
    return {
        "rows": [
            {
                "id": row.id,
                "at": getattr(row, instant),
                "display_name": display_name(ctx, row),
                "subject": row.last_message_subject or row.subject,
            }
            for row in found
        ]
    }


@operation(
    "email_inbox.conversation.count_awaiting_reply",
    kind="query",
    permission="email_inbox.view",
    input=NoticeCountIn,
    output=AwaitingCountOut,
    ai=INTERNAL,
)
def count_awaiting_reply(ctx: OperationContext, data: NoticeCountIn) -> dict:
    return {"count": _important(ctx).filter(AWAITING_REPLY).count()}


@operation(
    "email_inbox.conversation.notices",
    kind="query",
    permission="email_inbox.view",
    input=NoticesIn,
    output=NoticesOut,
    ai=INTERNAL,
)
def notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """Each conversation waiting for an answer whose customer's last email reached the Hub since ``data.since`` (read
    late, its own date may be older), that the caller hears: the device tells each (conversation, email instant) once,
    so writing again is told again."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    rows = _important(ctx).alias(arrived=ARRIVED).filter(AWAITING_REPLY, hears_new_messages(actor_id(ctx), "arrived"))
    return _told(ctx, rows.filter(arrived__gte=since), "last_inbound_at", data.limit)


@operation(
    "email_inbox.conversation.count_assigned",
    kind="query",
    permission="email_inbox.view",
    input=NoticeCountIn,
    output=AssignedCountOut,
    ai=INTERNAL,
)
def count_assigned(ctx: OperationContext, data: NoticeCountIn) -> dict:
    return {"count": _important(ctx).filter(AWAITING_REPLY, given_by_another(actor_id(ctx))).count()}


@operation(
    "email_inbox.conversation.assigned_notices",
    kind="query",
    permission="email_inbox.view",
    input=NoticesIn,
    output=NoticesOut,
    ai=INTERNAL,
)
def assigned_notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """Each conversation somebody else assigned to the caller since ``data.since``, by the instant it was assigned: the
    device tells each (conversation, instant) once, so assigned to them again is told again."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    return _told(ctx, _important(ctx).filter(given_since(actor_id(ctx), since)), "assigned_at", data.limit)
