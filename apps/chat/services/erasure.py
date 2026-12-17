"""Erasing conversations: with their messages, their files and the block of each email none of whose conversations is
left, saying so of each. Erasing a customer's data erases theirs (CHAT-F17), and a conversation goes a year after its
last message (CHAT-F23)."""

import logging

from django.core.files.storage import storages
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, on_commit, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import Attachment, Conversation
from apps.chat.queries.attachments import stored
from apps.chat.queries.blocking import blocks_of
from apps.chat.queries.conversations import RECEIVE
from apps.chat.queries.erasure import expired
from apps.chat.schemas import NoIn
from apps.chat.schemas.conversations import ExpireOut
from base.files.store import STORE_ERRORS

logger = logging.getLogger(__name__)

#: How many conversations one run of the yearly erasure takes.
RUN_BATCH = 500


# Not an assistant tool: the scheduled task of every day.
@operation("chat.conversation.expire", kind="command", permission=RECEIVE, input=NoIn, output=ExpireOut, ai=INTERNAL)
def expire(ctx: OperationContext, data: NoIn) -> dict:
    # Another run, or the erasure of a customer's data, holding some of them erases those.
    rows = expired(timezone.now()).select_for_update(skip_locked=True).order_by("last_message_at", "id")
    return {"count": erase(ctx, list(rows.only("id", "email")[:RUN_BATCH]))}


def erase(ctx: OperationContext, rows: list[Conversation]) -> int:
    """Erases the conversations ``rows``, which the caller locked; their files go after the COMMIT. How many."""
    ids = [row.id for row in rows]
    keys = list(Attachment.objects.filter(message__conversation__in=ids).values_list("file_key", flat=True))
    for conversation_id in ids:
        record_event(ctx, events.CONVERSATION_ERASED, {"id": str(conversation_id)})
    Conversation.objects.filter(pk__in=ids).delete()
    _unblock_gone({row.email for row in rows})
    if keys:
        on_commit(lambda: _forget(ctx, keys))
    return len(ids)


def _unblock_gone(emails: set[str]) -> None:
    """Drops the block of each of ``emails`` with no conversation left: it was personal data of whoever wrote."""
    # The block locked before looking: an erasure of the email's other conversation at the same time waits here for
    # this one's COMMIT, and then no longer finds this one's conversation. The same order in each, against a deadlock.
    for email in sorted(emails, key=str.upper):
        blocks = blocks_of(email)
        if list(blocks.select_for_update()) and not Conversation.objects.filter(email__iexact=email).exists():
            blocks.delete()


def _forget(ctx: OperationContext, keys: list[str]) -> None:
    """Deletes the files at ``keys``, after the COMMIT that erased their messages."""
    for key in keys:
        try:
            storages["hub_files"].delete(stored(ctx, key))
        except STORE_ERRORS:
            # Their messages are gone; a file left behind only takes space, and support can clear it.
            logger.exception("chat: the file %s could not be deleted", key)
