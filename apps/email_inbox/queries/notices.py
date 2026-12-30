"""What the inbox tells a person, for the bell and the device: the customer emails waiting for an answer
(EMAIL_INBOX-F05), what somebody else assigned to them (F15) and their own scheduled emails that were not sent (F30).
Only «Important» (newsletters and notices tell nobody) and only the accounts the person sees; a new email of an
assigned conversation is told only to whoever has it."""

from django.db.models import Q, QuerySet
from django.db.models.functions import Coalesce
from django.utils import timezone
from live.context import OperationContext
from live.operations import operation

from apps.email_inbox.models import Conversation, Draft, View
from apps.email_inbox.queries import access
from apps.email_inbox.queries.conversations import AWAITING_REPLY, actor_id, display_name
from apps.email_inbox.queries.drafts import recipients, without_author
from apps.email_inbox.schemas.notices import (
    AssignedCountOut,
    AwaitingCountOut,
    FailedCountOut,
    FailedNoticesOut,
    NoticeCountIn,
    NoticesIn,
    NoticesOut,
)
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
)
def count_awaiting_reply(ctx: OperationContext, data: NoticeCountIn) -> dict:
    """How many open email conversations that matter (no newsletters nor notices) of the mailboxes the person sees end
    with the customer's email, still unanswered. Only the figure: which ones, the list of email conversations says."""
    return {"count": _important(ctx).filter(AWAITING_REPLY).count()}


@operation(
    "email_inbox.conversation.notices",
    kind="query",
    permission="email_inbox.view",
    input=NoticesIn,
    output=NoticesOut,
)
def notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """The customer emails that arrived lately (the last 24 hours, or since an instant) and are still
    unanswered, newest first: who wrote and the subject. Of the mailboxes the person sees, assigned to them or to nobody.

    Counted by when the Hub got the email (read late, its own date may be older): the device tells each (conversation,
    email instant) once, so writing again is told again."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    rows = _important(ctx).alias(arrived=ARRIVED).filter(AWAITING_REPLY, hears_new_messages(actor_id(ctx), "arrived"))
    return _told(ctx, rows.filter(arrived__gte=since), "last_inbound_at", data.limit)


@operation(
    "email_inbox.conversation.count_assigned",
    kind="query",
    permission="email_inbox.view",
    input=NoticeCountIn,
    output=AssignedCountOut,
)
def count_assigned(ctx: OperationContext, data: NoticeCountIn) -> dict:
    """How many email conversations a colleague assigned to the person are still unanswered. Only the figure."""
    return {"count": _important(ctx).filter(AWAITING_REPLY, given_by_another(actor_id(ctx))).count()}


@operation(
    "email_inbox.conversation.assigned_notices",
    kind="query",
    permission="email_inbox.view",
    input=NoticesIn,
    output=NoticesOut,
)
def assigned_notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """The email conversations a colleague assigned to the person lately (the last 24 hours, or since an instant),
    newest first: who wrote and the subject.

    The device tells each (conversation, instant it was assigned) once, so assigned to them again is told again."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    return _told(ctx, _important(ctx).filter(given_since(actor_id(ctx), since)), "assigned_at", data.limit)


def _not_sent(ctx: OperationContext):
    """The scheduled emails that could not leave on the accounts the caller reaches: their own, and those whose author
    is gone or no longer reaches the account, for somebody to take them. Whoever lost an account is told nothing of it."""
    rows = Draft.objects.filter(status=Draft.Status.FAILED, account__in=access.accounts_of(ctx))
    person = actor_id(ctx)
    return rows.filter(Q(author_id=person) | without_author()) if person else rows.none()


@operation(
    "email_inbox.draft.count_failed",
    kind="query",
    permission="email_inbox.reply",
    input=NoticeCountIn,
    output=FailedCountOut,
)
def count_failed(ctx: OperationContext, data: NoticeCountIn) -> dict:
    """How many emails the person scheduled could not leave at the time set and were not sent. Only the figure."""
    return {"count": _not_sent(ctx).count()}


def _failed_row(ctx: OperationContext, draft: Draft) -> dict:
    if draft.conversation is not None:
        shown, opens = display_name(ctx, draft.conversation), f"conversation={draft.conversation_id}"
    else:
        shown, opens = recipients(ctx, draft.to[:1]), f"compose={draft.id}"
    return {"id": draft.id, "at": draft.send_at, "display_name": shown, "reason": draft.error_message, "opens": opens}


@operation(
    "email_inbox.draft.failed_notices",
    kind="query",
    permission="email_inbox.reply",
    input=NoticesIn,
    output=FailedNoticesOut,
)
def failed_notices(ctx: OperationContext, data: NoticesIn) -> dict:
    """The emails the person scheduled that were to leave lately (the last 24 hours, or since an instant) and
    could not, newest first: whom each was for and why it did not leave.

    The device tells each (email, time it was to leave) once, so one scheduled again that fails again is told again."""
    since = data.since or timezone.now() - NOTICES_WINDOW
    rows = _not_sent(ctx).filter(send_at__gte=since).select_related("conversation__customer")
    return {"rows": [_failed_row(ctx, draft) for draft in rows.order_by("-send_at", "-id")[: data.limit]]}
