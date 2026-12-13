"""The chat's keys: the link of a conversation, which its emails carry in the address's fragment, and the cookie that
remembers a customer's device. The Hub keeps only their SHA-256."""

import base64
import hashlib
import hmac
import secrets
from uuid import UUID

from django.conf import settings

COOKIE = "chat_device"
COOKIE_AGE = 183 * 24 * 60 * 60


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def key_for(conversation_id: UUID) -> str:
    """The link key of a conversation: unguessable without the Hub's secret, and the same each time it is asked for, so
    that every email of the conversation carries it although only its hash is kept."""
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


def new_device_key() -> str:
    return secrets.token_urlsafe(32)
