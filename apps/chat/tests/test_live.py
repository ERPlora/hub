"""Chat's live queries: its settings and the bell's count follow its own changes and the inbox's accounts."""

from live.live_registry import live_registry

from apps.chat import events

FOLLOWED = [events.SETTINGS_UPDATED, "email_inbox.account.disconnected", "email_inbox.account.updated"]


def chat_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("chat.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_settings_and_the_bell_follow_the_chat_and_its_account():
    assert chat_queries() == {"chat.settings.get": FOLLOWED, "chat.page.closed_count": FOLLOWED}


def test_disconnecting_the_chats_account_re_runs_both():
    assert live_registry.affected(["email_inbox.account.disconnected"]) >= {"chat.settings.get", "chat.page.closed_count"}
