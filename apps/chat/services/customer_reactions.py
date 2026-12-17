"""Reactions to Customers (``events.py``): a card made, corrected or brought back claims the conversations of its email
that have no live card (CHAT-F16), a merged card hands them to the one that stays, a deleted card lets them go and an
erased card erases them, with their messages, their files and the block of each email none of whose conversations is
left (CHAT-F17). Each changes nothing when repeated."""

import logging
from uuid import UUID

from django.core.files.storage import storages
from django.db.models import Q, QuerySet
from django.utils import timezone
from live.context import OperationContext
from live.operations import INTERNAL, on_commit, operation
from live.outbox import record_event

from apps.chat import events
from apps.chat.models import Attachment, Conversation
from apps.chat.queries.attachments import stored
from apps.chat.queries.blocking import blocks_of
from apps.chat.queries.conversations import RECEIVE
from apps.chat.schemas.conversations import ReactionOut
from apps.customer.services.writes import lock_card_of_its_email, lock_cards_with_emails, lock_customers
from base.files.store import STORE_ERRORS
from base.schemas.customer_events import CardIn, ErasedIn, MergedIn

logger = logging.getLogger(__name__)

#: A conversation whose card is gone or was never there: one a live card of its email may claim.
WITHOUT_A_LIVE_CARD = Q(customer__isnull=True) | Q(customer__deleted_at__isnull=False)


def _join(ctx: OperationContext, rows: QuerySet, card_id: UUID | None) -> list[UUID]:
    """Joins the conversations of ``rows``, locked, to ``card_id`` (none: to no card) and says so of each; their ids."""
    ids = list(rows.select_for_update(of=("self",)).values_list("id", flat=True))
    if ids:
        Conversation.objects.filter(pk__in=ids).update(customer_id=card_id, updated_at=timezone.now())
    for conversation_id in ids:
        linked = None if card_id is None else str(card_id)
        record_event(ctx, events.CUSTOMER_LINKED, {"id": str(conversation_id), "customer_id": linked})
    return ids


# Not an assistant tool: the system's reaction to customer.customer.created, updated and restored.
@operation(
    "chat.conversation.claim_for_customer",
    kind="command",
    permission=RECEIVE,
    input=CardIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def claim_for_customer(ctx: OperationContext, data: CardIn) -> dict:
    # The card before its email's conversations.
    card = lock_card_of_its_email(data.id)
    if card is None:
        return {"count": 0}
    unclaimed = Conversation.objects.filter(WITHOUT_A_LIVE_CARD, email__iexact=card.email.strip())
    return {"count": len(_join(ctx, unclaimed, card.id))}


# Not an assistant tool: the system's reaction to customer.customer.merged.
@operation(
    "chat.conversation.move_customer",
    kind="command",
    permission=RECEIVE,
    input=MergedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def move_customer(ctx: OperationContext, data: MergedIn) -> dict:
    # The card that stays before the conversations that move to it; one deleted meanwhile takes nothing.
    if data.id == data.absorbed_id or not lock_customers([data.id]):
        return {"count": 0}
    return {"count": len(_join(ctx, Conversation.objects.filter(customer_id=data.absorbed_id), data.id))}


# Not an assistant tool: the system's reaction to customer.customer.deleted.
@operation(
    "chat.conversation.release_customer",
    kind="command",
    permission=RECEIVE,
    input=CardIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def release_customer(ctx: OperationContext, data: CardIn) -> dict:
    rows = Conversation.objects.filter(customer_id=data.id)
    # The other live card of each email, before the conversations it claims.
    claims = lock_cards_with_emails(set(rows.values_list("email", flat=True)))
    released = _join(ctx, rows, None)
    for email, card_id in claims.items():
        _join(ctx, Conversation.objects.filter(pk__in=released, email__iexact=email), card_id)
    return {"count": len(released)}


# Not an assistant tool: the system's reaction to customer.customer.erased.
@operation(
    "chat.conversation.erase_for_customer",
    kind="command",
    permission=RECEIVE,
    input=ErasedIn,
    output=ReactionOut,
    ai=INTERNAL,
)
def erase_for_customer(ctx: OperationContext, data: ErasedIn) -> dict:
    rows = list(Conversation.objects.select_for_update().filter(customer_id=data.id))
    keys = list(Attachment.objects.filter(message__conversation__in=rows).values_list("file_key", flat=True))
    for conversation in rows:
        record_event(ctx, events.CONVERSATION_ERASED, {"id": str(conversation.id)})
        conversation.delete()
    _unblock_gone({conversation.email for conversation in rows})
    if keys:
        on_commit(lambda: _forget(ctx, keys))
    return {"count": len(rows)}


def _unblock_gone(emails: set[str]) -> None:
    """Drops the block of each of ``emails`` with no conversation left: it was personal data of the erased customer."""
    # The block locked before looking: an erasure of the email's other conversation at the same time waits here for
    # this one's COMMIT, and then no longer finds this one's conversation. The same order everywhere, against a deadlock.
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
