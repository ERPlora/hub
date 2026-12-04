"""A secret kept encrypted in the hub's database, under a Fernet key of the environment (Secrets Manager in AWS).

Each caller names its key by its setting; the automations' secrets and the email inbox's passwords share
``FLOW_SECRETS_KEY``. With another key, what was sealed cannot be opened.
"""

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings


class Unavailable(Exception):
    """This server has no usable key of that name: no secret can be kept or used."""


class Unreadable(Exception):
    """A kept value this server's key cannot open (the key changed)."""


def _fernet(key_name: str) -> Fernet | None:
    try:
        return Fernet(str(getattr(settings, key_name, "")).strip())
    except ValueError:
        return None


def _usable(key_name: str) -> Fernet:
    fernet = _fernet(key_name)
    if fernet is None:
        raise Unavailable(f"{key_name} is not set or is not a Fernet key.")
    return fernet


def available(key_name: str) -> bool:
    """Whether this server can keep and use secrets under ``key_name``."""
    return _fernet(key_name) is not None


def seal(value: str, *, key_name: str) -> str:
    """``value`` encrypted, as text; ``Unavailable`` without a usable key."""
    return _usable(key_name).encrypt(value.encode()).decode()


def open_value(token: str, *, key_name: str) -> str:
    """The value ``seal`` kept; ``Unavailable`` without a key, ``Unreadable`` if this key cannot open it."""
    fernet = _usable(key_name)
    try:
        return fernet.decrypt(token.encode()).decode()
    except InvalidToken, ValueError:
        # From None: a decoding error holds the opened bytes, and a traceback would print them.
        raise Unreadable("The kept secret cannot be opened with this server's key.") from None
