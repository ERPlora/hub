"""Chat's live queries and the events that re-run them after the COMMIT.

The team's screen is live (CHAT-F02, F03): a message coming or going, a conversation read, closed or reopened, joined to
a card, blocked, unblocked or erased re-runs what shows it, and a card renamed, merged, deleted, brought back or erased re-runs what paints
its name. An open conversation also says at once whether its customer gets the emails (CHAT-F18). The bell and the device's notices follow what changes the unread conversations (CHAT-F14).
"""

from live.live_registry import live

from apps.chat import events as E
from apps.customer import events as customer

CONVERSATIONS = [
    E.CONVERSATION_STARTED,
    E.MESSAGE_RECEIVED,
    E.MESSAGE_SENT,
    E.CONVERSATION_READ,
    E.STATUS_CHANGED,
    E.CUSTOMER_LINKED,
    E.CONVERSATION_ERASED,
    E.CONVERSATION_BLOCKED,
    E.CONVERSATION_UNBLOCKED,
]
#: A card's name is painted on the team's screen.
CARD = [
    customer.CUSTOMER_UPDATED,
    customer.CUSTOMER_MERGED,
    customer.CUSTOMER_DELETED,
    customer.CUSTOMER_RESTORED,
    customer.CUSTOMER_ERASED,
]
UNREAD = [E.MESSAGE_RECEIVED, E.CONVERSATION_READ, E.CONVERSATION_ERASED]

live("chat.settings.get", on=[E.SETTINGS_UPDATED])
live("chat.conversation.list", on=[*CONVERSATIONS, *CARD])
live("chat.conversation.get", on=[*CONVERSATIONS, E.EMAILS_CHANGED, *CARD])
live("chat.message.list", on=[E.MESSAGE_RECEIVED, E.MESSAGE_SENT, E.CONVERSATION_ERASED])
live("chat.conversation.count_unread", on=UNREAD)
# The notices' titles are a card's name.
live("chat.conversation.notices", on=[*UNREAD, E.CUSTOMER_LINKED, *CARD])
