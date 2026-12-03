"""Live queries of the email inbox and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.customer import events as customer
from apps.email_inbox import events as E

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
    E.CONVERSATION_READ,
    E.ASSIGNED,
    E.STATUS_CHANGED,
    E.MOVED,
    E.CUSTOMER_LINKED,
    E.ERASED,
]

live("email_inbox.conversation.list", on=[*INBOX, *REACH, *CARD])
live("email_inbox.conversation.detail", on=[*INBOX, *REACH, *CARD])
live(
    "email_inbox.message.list",
    on=[E.MESSAGE_RECEIVED, E.MESSAGE_SENT, E.MESSAGE_DELIVERED, E.MESSAGE_FAILED, E.ERASED, *REACH],
)
live("email_inbox.note.list", on=[E.NOTE_ADDED, E.NOTE_DELETED, E.ERASED, *REACH])
