"""Chat's events (``<app>.<entity>.<fact>``), recorded by its services. They carry ids, never a customer's email, name
or text."""

SETTINGS_UPDATED = "chat.settings.updated"
CONVERSATION_STARTED = "chat.conversation.started"
MESSAGE_RECEIVED = "chat.message.received"

ALL = [SETTINGS_UPDATED, CONVERSATION_STARTED, MESSAGE_RECEIVED]
