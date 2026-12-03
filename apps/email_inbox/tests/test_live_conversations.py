"""The inbox is live: which events re-run the list, a conversation, its thread and its notes. An account's access or its
reading changes what one sees; a customer card renamed, merged, deleted, restored or erased changes the names they
paint. The chat's transcript is read again by the chat, never followed."""

from live.live_registry import live_registry

from apps.email_inbox import events as E

CARD = [
    "customer.customer.updated",
    "customer.customer.merged",
    "customer.customer.deleted",
    "customer.customer.restored",
    "customer.customer.erased",
]
REACH = [E.ACCOUNT_CONNECTED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED]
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


def test_each_screen_and_its_events():
    followed = live_registry.subscribable
    assert followed["email_inbox.conversation.list"] == [*INBOX, *REACH, *CARD]
    assert followed["email_inbox.conversation.detail"] == [*INBOX, *REACH, *CARD]
    assert followed["email_inbox.message.list"] == [
        E.MESSAGE_RECEIVED,
        E.MESSAGE_SENT,
        E.MESSAGE_DELIVERED,
        E.MESSAGE_FAILED,
        E.ERASED,
        *REACH,
    ]
    assert followed["email_inbox.note.list"] == [E.NOTE_ADDED, E.NOTE_DELETED, E.ERASED, *REACH]
    assert "email_inbox.conversation.transcript" not in followed


def test_the_registry_is_valid():
    assert live_registry.check() == []
