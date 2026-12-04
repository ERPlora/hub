"""The secret key a business signs its Redsys payments with, kept sealed under ``settings.REDSYS_CREDENTIALS_KEY``."""

from django.utils.translation import gettext_lazy as _
from live.errors import Conflict
from pydantic import SecretStr

from apps.redsys.models import Settings
from base import sealing

KEY_NAME = "REDSYS_CREDENTIALS_KEY"
STORAGE_UNAVAILABLE = _("The secret key cannot be saved right now.")


def storage_available() -> bool:
    """Whether this server can keep and open keys."""
    return sealing.available(KEY_NAME)


def sealed(key: str) -> str:
    """``key`` as the settings keep it; refused on a server that cannot keep keys."""
    try:
        return sealing.seal(key, key_name=KEY_NAME)
    except sealing.Unavailable:
        raise Conflict(str(STORAGE_UNAVAILABLE), code="redsys.key_storage_unavailable") from None


def of(settings: Settings) -> SecretStr | None:
    """The business's key; none when it saved none or this server can no longer open it."""
    if not settings.key_token:
        return None
    try:
        return SecretStr(sealing.open_value(settings.key_token, key_name=KEY_NAME))
    except sealing.Unavailable, sealing.Unreadable:
        return None
