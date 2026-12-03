"""Events of the email inbox (``email_inbox.<entity>.<fact>``).

``services`` records them in the outbox, in the command's transaction; live.py names the ones that re-run each live
query. They carry ids only, never an address, a name, a subject nor a text of an email.
"""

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
CONVERSATION_READ = "email_inbox.conversation.read"
ASSIGNED = "email_inbox.conversation.assigned"
STATUS_CHANGED = "email_inbox.conversation.status_changed"
MOVED = "email_inbox.conversation.moved"
CUSTOMER_LINKED = "email_inbox.conversation.customer_linked"
ERASED = "email_inbox.conversation.erased"
NOTE_ADDED = "email_inbox.note.added"
NOTE_DELETED = "email_inbox.note.deleted"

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
    CONVERSATION_READ,
    ASSIGNED,
    STATUS_CHANGED,
    MOVED,
    CUSTOMER_LINKED,
    ERASED,
    NOTE_ADDED,
    NOTE_DELETED,
]
