"""The chat's key: the link of an email's one conversation with a business, which the chat page keeps and its emails
carry in the page's address, ``/chat/<key>`` (43 characters of base64url, the form ``public_root_pages`` of ``apps.py``
takes). The Hub keeps only its SHA-256."""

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


def key_of(scope: Scope, conversation) -> str:
    """The key of ``conversation`` in the business of ``scope``."""
    return key_for(hub_id(scope), conversation.email)


def seal(scope: Scope, conversation) -> str:
    """Keeps on ``conversation`` the hash of its key, which it gives; a conversation the code of before signed by its
    id takes its email's from its next message on."""
    key = key_of(scope, conversation)
    conversation.token_hash = hash_key(key)
    return key
