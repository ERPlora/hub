"""Live queries of Redsys and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.redsys.events import SETTINGS_UPDATED

live("redsys.settings.get", on=[SETTINGS_UPDATED])
