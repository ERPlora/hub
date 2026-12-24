"""Events of the email inbox (``email_inbox.<entity>.<fact>``) and its reactions to Customers.

``services`` records them in the outbox, in the command's transaction; live.py names the ones that re-run each live
query. They carry ids only, never an address, a name, a subject nor a text of an email or of a draft.

Reactions (WORKBOOK «A qué reacciona»): a card created, corrected or brought back from the separate copy claims the
conversations of its address that have no card (F08), a merged card hands its conversations to the one that stays
(F22), a deleted card lets them go (another live card of the address may claim them) and an erased card erases them
(F21), each through an operation of this app run as the system, in its own transaction. The worker's outbox relay hands
each delivered event to ``react``; the operations are idempotent, so a repeated delivery changes nothing.
"""

from typing import Any

from live.context import Scope, system_context
from live.operations import get

ACCOUNT_CONNECTED = "email_inbox.account.connected"
ACCOUNT_UPDATED = "email_inbox.account.updated"
ACCOUNT_ACCESS_CHANGED = "email_inbox.account.access_changed"
ACCOUNT_DISCONNECTED = "email_inbox.account.disconnected"
#: A reading of the account ended, well or not: its state, its last reading and its unread figures may have changed.
ACCOUNT_SYNCED = "email_inbox.account.synced"
MESSAGE_RECEIVED = "email_inbox.message.received"
MESSAGE_SENT = "email_inbox.message.sent"
MESSAGE_DELIVERED = "email_inbox.message.delivered"
MESSAGE_FAILED = "email_inbox.message.failed"
#: An email moved to a conversation of its own, or put back in the one it came from (``from_conversation_id``).
MESSAGE_MOVED = "email_inbox.message.moved"
CONVERSATION_READ = "email_inbox.conversation.read"
ASSIGNED = "email_inbox.conversation.assigned"
STATUS_CHANGED = "email_inbox.conversation.status_changed"
MOVED = "email_inbox.conversation.moved"
CUSTOMER_LINKED = "email_inbox.conversation.customer_linked"
ERASED = "email_inbox.conversation.erased"
NOTE_ADDED = "email_inbox.note.added"
NOTE_DELETED = "email_inbox.note.deleted"
#: A draft's first save: it appears.
DRAFT_CREATED = "email_inbox.draft.created"
DRAFT_SAVED = "email_inbox.draft.saved"
DRAFT_DISCARDED = "email_inbox.draft.discarded"
DRAFT_TAKEN = "email_inbox.draft.taken"
#: Sent: on its way, leaving a few seconds later unless its author takes it back (``later`` false); or scheduled for a
#: time to come, or moved to another time (``later`` true).
DRAFT_SCHEDULED = "email_inbox.draft.scheduled"
#: Taken back before it left, back from its way because it could not leave, or a scheduled one cancelled: a draft again.
DRAFT_CANCELLED = "email_inbox.draft.cancelled"
#: Scheduled, and it could not leave at its time: «Not sent», told to whoever scheduled it.
DRAFT_FAILED = "email_inbox.draft.failed"

ALL = [
    ACCOUNT_CONNECTED,
    ACCOUNT_UPDATED,
    ACCOUNT_ACCESS_CHANGED,
    ACCOUNT_DISCONNECTED,
    ACCOUNT_SYNCED,
    MESSAGE_RECEIVED,
    MESSAGE_SENT,
    MESSAGE_DELIVERED,
    MESSAGE_FAILED,
    MESSAGE_MOVED,
    CONVERSATION_READ,
    ASSIGNED,
    STATUS_CHANGED,
    MOVED,
    CUSTOMER_LINKED,
    ERASED,
    NOTE_ADDED,
    NOTE_DELETED,
    DRAFT_CREATED,
    DRAFT_SAVED,
    DRAFT_DISCARDED,
    DRAFT_TAKEN,
    DRAFT_SCHEDULED,
    DRAFT_CANCELLED,
    DRAFT_FAILED,
]
#: What changes the drafts one sees: one written, thrown away, taken, sent, scheduled, taken back or not sent, and one
#: that left.
DRAFT_EVENTS = [
    DRAFT_CREATED,
    DRAFT_SAVED,
    DRAFT_DISCARDED,
    DRAFT_TAKEN,
    DRAFT_SCHEDULED,
    DRAFT_CANCELLED,
    DRAFT_FAILED,
    MESSAGE_SENT,
]
#: What changes the mark of a conversation's row: a draft appears, goes, changes hands, goes out, is scheduled or is not
#: sent; never each save.
DRAFT_MARK_EVENTS = [
    DRAFT_CREATED,
    DRAFT_DISCARDED,
    DRAFT_TAKEN,
    DRAFT_SCHEDULED,
    DRAFT_CANCELLED,
    DRAFT_FAILED,
    MESSAGE_SENT,
]
#: What changes the scheduled emails not sent that a person is told of (F30; the bell's count and the device's
#: notices): one not sent, taken, sent now, scheduled again or cancelled, and what the person reaches.
FAILED_EVENTS = [
    DRAFT_FAILED,
    DRAFT_TAKEN,
    DRAFT_SCHEDULED,
    DRAFT_CANCELLED,
    MESSAGE_SENT,
    ERASED,
    ACCOUNT_ACCESS_CHANGED,
    ACCOUNT_DISCONNECTED,
]

#: What changes whether a conversation of «Important» the person reaches waits for an answer (EMAIL_INBOX-F05; the
#: bell's count): an email in, out, back as a scheduled one its server did not take, or moved to a conversation of its
#: own, its status, a move between «Important» and «Other», its erasure, and which accounts the person reaches (an
#: account connected, its access, its disconnection, a reading that drops what was deleted in the mailbox). Never a read,
#: a note nor a card joined.
AWAITING_REPLY_EVENTS = [
    MESSAGE_RECEIVED,
    MESSAGE_SENT,
    MESSAGE_FAILED,
    MESSAGE_MOVED,
    STATUS_CHANGED,
    MOVED,
    ERASED,
    ACCOUNT_CONNECTED,
    ACCOUNT_ACCESS_CHANGED,
    ACCOUNT_DISCONNECTED,
    ACCOUNT_SYNCED,
]
#: What changes the conversations somebody else assigned to a person that wait for an answer (F15; the bell's count).
ASSIGNED_AWAITING_EVENTS = [*AWAITING_REPLY_EVENTS, ASSIGNED]
#: What may leave a customer waiting anew (the device's notices): an email of theirs, a conversation opened again or
#: moved to «Important».
NOTICE_EVENTS = [MESSAGE_RECEIVED, STATUS_CHANGED, MOVED]

# The Customers app's events (its WORKBOOK fixes their payload: ``{"id"}``, merged adds ``absorbed_id``).
CUSTOMER_CREATED = "customer.customer.created"
CUSTOMER_UPDATED = "customer.customer.updated"
CUSTOMER_RESTORED = "customer.customer.restored"
CUSTOMER_MERGED = "customer.customer.merged"
CUSTOMER_DELETED = "customer.customer.deleted"
CUSTOMER_ERASED = "customer.customer.erased"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    CUSTOMER_CREATED: "email_inbox.conversation.claim_for_customer",
    CUSTOMER_UPDATED: "email_inbox.conversation.claim_for_customer",
    CUSTOMER_RESTORED: "email_inbox.conversation.claim_for_customer",
    CUSTOMER_MERGED: "email_inbox.conversation.move_customer",
    CUSTOMER_DELETED: "email_inbox.conversation.release_customer",
    CUSTOMER_ERASED: "email_inbox.conversation.erase_for_customer",
}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import Conversation, View  # the models are not loaded yet when this module is

    return {STATUS_CHANGED: {"status": Conversation.Status}, MOVED: {"view": View}}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    operation_name = REACTIONS.get(name)
    if operation_name is None:
        return None
    reaction = get(operation_name)
    return reaction(system_context(scope), reaction.input.model_validate(payload))
