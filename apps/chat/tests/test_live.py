"""Chat's live queries: its settings follow its own changes."""

from live.live_registry import live_registry

from apps.chat import events


def chat_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("chat.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_settings_follow_the_chat_s_changes():
    assert chat_queries() == {"chat.settings.get": [events.SETTINGS_UPDATED]}
