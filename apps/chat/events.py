"""Chat's events (``<app>.<entity>.<fact>``), recorded by its services, and its reactions to Customers. They carry ids,
never a customer's email, name or text.

Reactions (WORKBOOK «A qué reacciona»): a card made, corrected or brought back claims the conversations of its email
that have no card, a merged card hands its conversations to the one that stays, a deleted card lets them go (another
live card of the email may claim them) and an erased card erases them, each through an operation of this app run as the
system, in its own transaction. The worker's outbox relay hands each delivered event to ``react``; the operations change
nothing when repeated.
"""

from typing import Any

from live.context import Scope

from base.reactions import react_with

SETTINGS_UPDATED = "chat.settings.updated"
CONVERSATION_STARTED = "chat.conversation.started"
MESSAGE_RECEIVED = "chat.message.received"
MESSAGE_SENT = "chat.message.sent"
CONVERSATION_READ = "chat.conversation.read"
STATUS_CHANGED = "chat.conversation.status_changed"
CUSTOMER_LINKED = "chat.conversation.customer_linked"
CONVERSATION_ERASED = "chat.conversation.erased"
EMAILS_CHANGED = "chat.conversation.emails_changed"
CONVERSATION_BLOCKED = "chat.conversation.blocked"
CONVERSATION_UNBLOCKED = "chat.conversation.unblocked"

ALL = [
    SETTINGS_UPDATED,
    CONVERSATION_STARTED,
    MESSAGE_RECEIVED,
    MESSAGE_SENT,
    CONVERSATION_READ,
    STATUS_CHANGED,
    CUSTOMER_LINKED,
    CONVERSATION_ERASED,
    EMAILS_CHANGED,
    CONVERSATION_BLOCKED,
    CONVERSATION_UNBLOCKED,
]

# The Customers app's events (its WORKBOOK fixes their payload: ``{"id"}``, merged adds ``absorbed_id``).
CUSTOMER_CREATED = "customer.customer.created"
CUSTOMER_UPDATED = "customer.customer.updated"
CUSTOMER_RESTORED = "customer.customer.restored"
CUSTOMER_MERGED = "customer.customer.merged"
CUSTOMER_DELETED = "customer.customer.deleted"
CUSTOMER_ERASED = "customer.customer.erased"

#: Event of another app → the operation of this app that reacts to it.
REACTIONS = {
    CUSTOMER_CREATED: "chat.conversation.claim_for_customer",
    CUSTOMER_UPDATED: "chat.conversation.claim_for_customer",
    CUSTOMER_RESTORED: "chat.conversation.claim_for_customer",
    CUSTOMER_MERGED: "chat.conversation.move_customer",
    CUSTOMER_DELETED: "chat.conversation.release_customer",
    CUSTOMER_ERASED: "chat.conversation.erase_for_customer",
}


def choices() -> dict:
    """The data of its events that only take the values of a list, by event, with the words of each (FLOW-F10)."""
    from .models import Conversation  # the models are not loaded yet when this module is

    return {STATUS_CHANGED: {"status": Conversation.Status}}


def react(scope: Scope, name: str, payload: dict[str, Any]):
    """Run this app's reaction to the event ``name`` of ``scope`` as the system; ``None`` if it has none."""
    return react_with(REACTIONS, scope, name, payload)
