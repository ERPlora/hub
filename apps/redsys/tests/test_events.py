"""Redsys's event vocabulary: ``redsys.<entity>.<fact in the past tense>``."""

from apps.redsys import events


def test_the_events():
    declared = {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}
    assert declared == {"SETTINGS_UPDATED": "redsys.settings.updated"}
    assert events.ALL == [events.SETTINGS_UPDATED]
