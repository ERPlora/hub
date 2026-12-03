"""Live queries of the email inbox and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.email_inbox import events as E

#: An account's own changes: its state after each reading, who sees it, the chat's mark.
ACCOUNT = [E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED]
#: What changes the unread conversations an account shows.
UNREAD = [E.MESSAGE_RECEIVED, E.CONVERSATION_READ, E.MOVED, E.ERASED]

live("email_inbox.account.list", on=[*ACCOUNT, *UNREAD])
live(
    "email_inbox.account.count_rejected",
    on=[E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED],
)
