"""Chat's events (``<app>.<entity>.<fact>``): recorded by services.py, cited by live.py and the bell.

Chat reacts to no event of another app: when the Email inbox disconnects the chat's account, the account's row goes
and the chat's settings lose it on their own (``on_delete=SET_NULL``).
"""

SETTINGS_UPDATED = "chat.settings.updated"
CONVERSATION_STARTED = "chat.conversation.started"

ALL = [SETTINGS_UPDATED, CONVERSATION_STARTED]
