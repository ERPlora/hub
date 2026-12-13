"""Chat's event vocabulary: ``chat.<entity>.<fact in the past tense>``; «read» is its own past."""

import re

from live.operations import NAME_RE

from apps.chat import events

PAST_FACT = re.compile(r"^chat\.[a-z_]+\.([a-z_]+ed|read)$")


def declared():
    return {name: value for name, value in vars(events).items() if name.isupper() and isinstance(value, str)}


def test_the_events_of_the_settings_and_of_what_the_page_sends():
    assert declared() == {
        "SETTINGS_UPDATED": "chat.settings.updated",
        "CONVERSATION_STARTED": "chat.conversation.started",
        "MESSAGE_RECEIVED": "chat.message.received",
    }
    assert events.ALL == list(declared().values())


def test_every_event_is_app_entity_fact_in_the_past():
    for value in declared().values():
        assert NAME_RE.match(value), value
        assert PAST_FACT.match(value), value
    assert PAST_FACT.match("chat.conversation.read")
    assert not PAST_FACT.match("chat.conversation.reads")
