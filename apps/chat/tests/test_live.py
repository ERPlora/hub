"""Chat's live queries: its settings follow its own changes, and the team's screen follows every message, read, status,
card, block and erasure, so that a conversation moves up by itself on every open screen (CHAT-F02, F14); an open conversation
also says at once when its customer stops or asks again for the emails (CHAT-F18)."""

from live.live_registry import live_registry

from apps.chat import events
from apps.customer import events as customer

CONVERSATIONS = [
    events.CONVERSATION_STARTED,
    events.MESSAGE_RECEIVED,
    events.MESSAGE_SENT,
    events.CONVERSATION_READ,
    events.STATUS_CHANGED,
    events.CUSTOMER_LINKED,
    events.CONVERSATION_ERASED,
    events.CONVERSATION_BLOCKED,
    events.CONVERSATION_UNBLOCKED,
]
CARD = [
    customer.CUSTOMER_UPDATED,
    customer.CUSTOMER_MERGED,
    customer.CUSTOMER_DELETED,
    customer.CUSTOMER_RESTORED,
    customer.CUSTOMER_ERASED,
]
UNREAD = [events.MESSAGE_RECEIVED, events.CONVERSATION_READ, events.CONVERSATION_ERASED]


def chat_queries():
    return {name: on for name, on in live_registry.subscribable.items() if name.startswith("chat.")}


def test_the_registry_is_valid():
    assert live_registry.check() == []


def test_the_settings_and_the_team_s_screen_follow_what_changes_them():
    assert chat_queries() == {
        "chat.settings.get": [events.SETTINGS_UPDATED],
        "chat.conversation.list": [*CONVERSATIONS, *CARD],
        "chat.conversation.get": [*CONVERSATIONS, events.EMAILS_CHANGED, *CARD],
        "chat.message.list": [events.MESSAGE_RECEIVED, events.MESSAGE_SENT, events.CONVERSATION_ERASED],
        "chat.conversation.count_unread": UNREAD,
        "chat.conversation.notices": [*UNREAD, events.CUSTOMER_LINKED, *CARD],
    }
