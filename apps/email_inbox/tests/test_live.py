"""Live queries of the accounts: Settings and the inbox's column of accounts follow every change of an account (its
state after each reading, who sees it) and of its unread figures; the bell's count follows the accounts' state."""

from live.live_registry import live_registry

from apps.email_inbox import events as E

ACCOUNT = {E.ACCOUNT_CONNECTED, E.ACCOUNT_UPDATED, E.ACCOUNT_ACCESS_CHANGED, E.ACCOUNT_DISCONNECTED, E.ACCOUNT_SYNCED}
UNREAD = {E.MESSAGE_RECEIVED, E.CONVERSATION_READ, E.MOVED, E.ERASED}


def test_the_accounts_follow_their_changes_and_their_unread():
    assert set(live_registry.subscribable["email_inbox.account.list"]) == ACCOUNT | UNREAD


def test_the_bells_count_follows_the_accounts_state():
    assert set(live_registry.subscribable["email_inbox.account.count_rejected"]) == {
        E.ACCOUNT_CONNECTED,
        E.ACCOUNT_UPDATED,
        E.ACCOUNT_DISCONNECTED,
        E.ACCOUNT_SYNCED,
    }


def test_the_registry_checks():
    assert live_registry.check() == []
