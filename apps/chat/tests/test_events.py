"""Chat's event vocabulary: ``chat.<entity>.<fact in the past tense>``; «read» and «sent» are their own past."""

import re

from live.operations import NAME_RE

from apps.chat import events
from apps.chat.models import Conversation

PAST_FACT = re.compile(r"^chat\.[a-z_]+\.([a-z_]+ed|read|sent)$")


def own():
    """The chat's own events, by name; the Customers' events it reacts to are not its own."""
    return {
        name: value
        for name, value in vars(events).items()
        if name.isupper() and isinstance(value, str) and value.startswith("chat.")
    }


def test_the_events_of_the_settings_of_the_page_of_the_team_and_of_the_customers_cards():
    assert own() == {
        "SETTINGS_UPDATED": "chat.settings.updated",
        "CONVERSATION_STARTED": "chat.conversation.started",
        "MESSAGE_RECEIVED": "chat.message.received",
        "MESSAGE_SENT": "chat.message.sent",
        "CONVERSATION_READ": "chat.conversation.read",
        "STATUS_CHANGED": "chat.conversation.status_changed",
        "CUSTOMER_LINKED": "chat.conversation.customer_linked",
        "CONVERSATION_ERASED": "chat.conversation.erased",
        "EMAILS_CHANGED": "chat.conversation.emails_changed",
        "CONVERSATION_BLOCKED": "chat.conversation.blocked",
        "CONVERSATION_UNBLOCKED": "chat.conversation.unblocked",
    }
    assert events.ALL == list(own().values())


def test_a_status_changed_says_its_status_by_the_words_of_the_list():
    assert events.choices() == {events.STATUS_CHANGED: {"status": Conversation.Status}}


def test_every_event_is_app_entity_fact_in_the_past():
    for value in own().values():
        assert NAME_RE.match(value), value
        assert PAST_FACT.match(value), value
    assert PAST_FACT.match("chat.conversation.read")
    assert not PAST_FACT.match("chat.conversation.reads")
