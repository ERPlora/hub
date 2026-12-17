"""Live queries of the email inbox and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.customer import events as customer
from apps.email_inbox import events as E

#: An account's own changes: its state after each reading, who sees it.
ACCOUNT = [E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED]
#: What changes the unread conversations an account shows.
UNREAD = [E.MESSAGE_RECEIVED, E.MESSAGE_MOVED, E.CONVERSATION_READ, E.MOVED, E.ERASED]
#: What one sees changes with an account's access, its connection and each reading of it (an email deleted in the
#: mailbox leaves the inbox at the next one).
REACH = [E.ACCOUNT_CONNECTED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED]
#: A card's name is painted in the inbox.
CARD = [
    customer.CUSTOMER_UPDATED,
    customer.CUSTOMER_MERGED,
    customer.CUSTOMER_DELETED,
    customer.CUSTOMER_RESTORED,
    customer.CUSTOMER_ERASED,
]
INBOX = [
    E.MESSAGE_RECEIVED,
    E.MESSAGE_SENT,
    E.MESSAGE_MOVED,
    E.CONVERSATION_READ,
    E.ASSIGNED,
    E.STATUS_CHANGED,
    E.MOVED,
    E.CUSTOMER_LINKED,
    E.ERASED,
]

live("email_inbox.account.list", on=[*ACCOUNT, *UNREAD])
for count in ("email_inbox.account.count_rejected", "email_inbox.account.count_signed_out"):
    live(count, on=[E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED])
live("email_inbox.conversation.list", on=[*INBOX, *REACH, *CARD, *E.DRAFT_MARK_EVENTS])
live("email_inbox.conversation.detail", on=[*INBOX, *REACH, *CARD])
live(
    "email_inbox.message.list",
    on=[E.MESSAGE_RECEIVED, E.MESSAGE_SENT, E.MESSAGE_DELIVERED, E.MESSAGE_FAILED, E.MESSAGE_MOVED, E.ERASED, *REACH],
)
live("email_inbox.note.list", on=[E.NOTE_ADDED, E.NOTE_DELETED, E.ERASED, *REACH])
# The drafts: the person's own, the reply being written in a conversation (and where it goes), and one by its id.
for drafts in ("email_inbox.draft.list", "email_inbox.draft.get"):
    live(drafts, on=[*E.DRAFT_EVENTS, E.ERASED, *REACH])
live("email_inbox.draft.for_conversation", on=[*E.DRAFT_EVENTS, E.MESSAGE_RECEIVED, E.MESSAGE_MOVED, E.ERASED, *REACH])
# What the bell and the device are told (F05, F15): the counts, and the notices, whose names are a card's.
live("email_inbox.conversation.count_awaiting_reply", on=E.AWAITING_REPLY_EVENTS)
live("email_inbox.conversation.count_assigned", on=E.ASSIGNED_AWAITING_EVENTS)
live("email_inbox.conversation.notices", on=[*E.AWAITING_REPLY_EVENTS, *CARD])
live("email_inbox.conversation.assigned_notices", on=[E.ASSIGNED, *REACH, *CARD])
# The person's scheduled emails that were not sent (F30), whose notices name a card.
live("email_inbox.draft.count_failed", on=E.FAILED_EVENTS)
live("email_inbox.draft.failed_notices", on=[*E.FAILED_EVENTS, *CARD])
