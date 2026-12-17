"""The chat's keys. An email's key is the link of its one conversation with a business, which only its emails carry, in
the page's address, ``/chat/<key>`` (43 characters of base64url, the form ``public_root_pages`` of ``apps.py`` takes).
A provisional key is that of the browser that started the conversation, which it keeps until the email's link opens
the conversation or the email writes without a key. The Hub keeps only their SHA-256."""

import base64
import hashlib
import hmac
from uuid import UUID

from django.conf import settings
from live.context import Scope

from base.operations import hub_id


def hash_key(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def normalized(email: str) -> str:
    """An email as the chat compares it: without its capitals nor the spaces around it."""
    return email.strip().lower()


def key_for(hub: UUID, email: str) -> str:
    """The link key of ``email``'s conversation with the business ``hub``: unguessable without the Hub's secret, and the
    same each time it is asked for, also for a conversation started again after the last one was erased, so that every
    email carries it although only its hash is kept."""
    message = f"chat:conversation:{hub}:{normalized(email)}".encode()
    signed = hmac.new(settings.SECRET_KEY.encode(), message, hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


def provisional_key(conversation_id: UUID) -> str:
    """The key of the browser that starts the conversation ``conversation_id``: of that conversation alone, and the one
    the browsers that started a conversation before each email had one already keep."""
    signed = hmac.new(settings.SECRET_KEY.encode(), f"chat:conversation:{conversation_id}".encode(), hashlib.sha256)
    return base64.urlsafe_b64encode(signed.digest()).decode().rstrip("=")


def is_email_key(key: str, conversation) -> bool:
    """Whether ``key`` is the key of ``conversation``'s emails, not the provisional key of the browser that started it
    (which the code of before kept in the same place)."""
    is_its_link = hmac.compare_digest(hash_key(key), conversation.token_hash)
    return is_its_link and not hmac.compare_digest(key, provisional_key(conversation.id))


def key_of(scope: Scope, conversation) -> str:
    """The key of ``conversation`` in the business of ``scope``."""
    return key_for(hub_id(scope), conversation.email)


def seal(scope: Scope, conversation) -> None:
    """Keeps on ``conversation`` the hash of its email's key. One the code of before signed by its id, while a deploy
    replaced it, takes it from its next message on, and its browser's key stays as its provisional key."""
    if conversation.token_hash == hash_key(provisional_key(conversation.id)):
        conversation.provisional_hash = conversation.token_hash
    conversation.token_hash = hash_key(key_of(scope, conversation))
