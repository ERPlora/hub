"""Chat's live queries and the events that re-run them after the COMMIT: its own changes, and the inbox's accounts,
whose address the settings show and whose disconnection closes the chat."""

from live.live_registry import live

from apps.chat.events import SETTINGS_UPDATED

FOLLOWED = [SETTINGS_UPDATED, "email_inbox.account.disconnected", "email_inbox.account.updated"]

live("chat.settings.get", on=FOLLOWED)
live("chat.page.closed_count", on=FOLLOWED)
