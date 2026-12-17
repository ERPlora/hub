"""Erasing conversations: their files first, then their messages and the block of each email none of whose
conversations is left, saying so of each. Erasing a customer's data erases theirs (CHAT-F17), and a conversation goes a
year after its last message (CHAT-F23)."""

import logging
from collections import defaultdict
from uuid import UUID

from django.core.files.storage import storages
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, operation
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
    due = expired(timezone.now()).select_for_update(skip_locked=True).order_by("last_message_at", "id")
    rows = list(due.only("id", "email")[:RUN_BATCH])
    files = _files_of(rows)
    return {"count": _erase_rows(ctx, [row for row in rows if _forgot(ctx, row.id, files[row.id])])}


def erase(ctx: OperationContext, rows: list[Conversation]) -> int:
    """Erases the conversations ``rows``, which the caller locked, after their files: a file the store cannot delete
    raises before anything is erased, and one already gone is no error. How many."""
    for keys in _files_of(rows).values():
        _forget(ctx, keys)
    return _erase_rows(ctx, rows)


def _files_of(rows: list[Conversation]) -> defaultdict[UUID, list[str]]:
    """The keys of the files of each of the conversations ``rows``, by conversation."""
    files = defaultdict(list)
    attachments = Attachment.objects.filter(message__conversation__in=rows)
    for conversation_id, key in attachments.values_list("message__conversation_id", "file_key"):
        files[conversation_id].append(key)
    return files


def _forget(ctx: OperationContext, keys: list[str]) -> None:
    """Deletes the files at ``keys`` from the store, before the rows that name them."""
    for key in keys:
        storages["hub_files"].delete(stored(ctx, key))


def _forgot(ctx: OperationContext, conversation_id: UUID, keys: list[str]) -> bool:
    """Whether the store deleted every file at ``keys``: if not, their conversation stays for the next run."""
    try:
        _forget(ctx, keys)
    except STORE_ERRORS:
        logger.exception("chat: a file of the conversation %s could not be deleted", conversation_id)
        return False
    return True


def _erase_rows(ctx: OperationContext, rows: list[Conversation]) -> int:
    ids = [row.id for row in rows]
    for conversation_id in ids:
        record_event(ctx, events.CONVERSATION_ERASED, {"id": str(conversation_id)})
    Conversation.objects.filter(pk__in=ids).delete()
    _unblock_gone({row.email for row in rows})
    return len(ids)


def _unblock_gone(emails: set[str]) -> None:
    """Drops the block of each of ``emails`` with no conversation left: it was personal data of whoever wrote."""
    # The block locked before looking: an erasure of the email's other conversation at the same time waits here for
    # this one's COMMIT, and then no longer finds this one's conversation. The same order in each, against a deadlock.
    for email in sorted(emails, key=str.upper):
        blocks = blocks_of(email)
        if list(blocks.select_for_update()) and not Conversation.objects.filter(email__iexact=email).exists():
            blocks.delete()
