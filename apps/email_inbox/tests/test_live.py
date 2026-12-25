"""The inbox is live: which events re-run each query. Settings and the column of accounts follow every change of an
account (its state after each reading, who sees it) and of its unread figures; the bell's count follows the accounts'
state; an account's access or its reading changes what one sees of the conversations; a customer card renamed, merged,
deleted, restored or erased changes the names they paint."""

from live.live_registry import live_registry

from apps.email_inbox import events as E

ACCOUNT = {E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED}
UNREAD = {E.MESSAGE_RECEIVED, E.MESSAGE_MOVED, E.CONVERSATION_READ, E.MOVED, E.ERASED}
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
    E.MESSAGE_MOVED,
    E.CONVERSATION_READ,
    E.ASSIGNED,
    E.STATUS_CHANGED,
    E.MOVED,
    E.CUSTOMER_LINKED,
    E.ERASED,
]


def test_the_accounts_follow_their_changes_and_their_unread():
    assert set(live_registry.subscribable["email_inbox.account.list"]) == ACCOUNT | UNREAD


def test_the_bells_count_follows_the_accounts_state():
    assert set(live_registry.subscribable["email_inbox.account.count_rejected"]) == {
        E.ACCOUNT_CONNECTED,
        E.ACCOUNT_UPDATED,
        E.ACCOUNT_DISCONNECTED,
        E.ACCOUNT_SYNCED,
    }


def test_each_screen_of_the_conversations_and_its_events():
    followed = live_registry.subscribable
    # The list marks whose reply each conversation has: it follows a draft that appears, goes, changes hands or goes
    # out, never each save.
    assert followed["email_inbox.conversation.list"] == [*INBOX, *REACH, *CARD, *E.DRAFT_MARK_EVENTS]
    assert E.DRAFT_SAVED not in E.DRAFT_MARK_EVENTS
    assert followed["email_inbox.conversation.detail"] == [*INBOX, *REACH, *CARD]
    assert followed["email_inbox.message.list"] == [
        E.MESSAGE_RECEIVED,
        E.MESSAGE_SENT,
        E.MESSAGE_DELIVERED,
        E.MESSAGE_FAILED,
        E.MESSAGE_MOVED,
        E.ERASED,
        *REACH,
    ]
    assert followed["email_inbox.note.list"] == [E.NOTE_ADDED, E.NOTE_DELETED, E.ERASED, *REACH]


def test_the_drafts_follow_each_draft_and_the_email_that_leaves():
    followed = live_registry.subscribable
    drafts = [*E.DRAFT_EVENTS, E.ERASED, *REACH]
    assert E.DRAFT_EVENTS == [
        E.DRAFT_CREATED,
        E.DRAFT_SAVED,
        E.DRAFT_DISCARDED,
        E.DRAFT_TAKEN,
        E.DRAFT_SCHEDULED,
        E.DRAFT_CANCELLED,
        E.DRAFT_FAILED,
        E.MESSAGE_SENT,
    ]
    assert followed["email_inbox.draft.list"] == drafts
    assert followed["email_inbox.draft.get"] == drafts
    # Where a reply goes changes with each email the other side sends, and with one moved in or out.
    assert followed["email_inbox.draft.for_conversation"] == [
        *E.DRAFT_EVENTS,
        E.MESSAGE_RECEIVED,
        E.MESSAGE_MOVED,
        E.ERASED,
        *REACH,
    ]


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_what_the_bell_and_the_device_are_told_follows_its_events():
    followed = live_registry.subscribable
    awaiting = [
        E.MESSAGE_RECEIVED, E.MESSAGE_SENT, E.MESSAGE_FAILED, E.MESSAGE_MOVED, E.STATUS_CHANGED, E.MOVED, E.ERASED, *REACH
    ]
    assert followed["email_inbox.conversation.count_awaiting_reply"] == awaiting
    assert followed["email_inbox.conversation.count_assigned"] == [*awaiting, E.ASSIGNED]
    assert followed["email_inbox.conversation.notices"] == [*awaiting, *CARD]
    assert followed["email_inbox.conversation.assigned_notices"] == [E.ASSIGNED, *REACH, *CARD]
    assert followed["email_inbox.draft.count_failed"] == E.FAILED_EVENTS
    assert followed["email_inbox.draft.failed_notices"] == [*E.FAILED_EVENTS, *CARD]
