"""Chat's live queries and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.chat.events import SETTINGS_UPDATED

live("chat.settings.get", on=[SETTINGS_UPDATED])
