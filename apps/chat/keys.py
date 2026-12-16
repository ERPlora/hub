"""The chat's key: the link of a conversation, which the chat page keeps and its emails carry in the address's
fragment. The Hub keeps only its SHA-256."""

import base64
import hashlib
import hmac
from uuid import UUID

from django.conf import settings


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def key_for(conversation_id: UUID) -> str:
    """The link key of a conversation: unguessable without the Hub's secret, and the same each time it is asked for, so
    that every email of the conversation carries it although only its hash is kept."""
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")
