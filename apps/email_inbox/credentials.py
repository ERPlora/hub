"""The passwords of the connected accounts, sealed with Fernet under ``settings.EMAIL_INBOX_CREDENTIALS_KEY`` (Secrets
Manager in AWS; never in the code).

Only ``unseal`` gives a password back, and only to talk to the account's own server (``mailserver.password_of``): no
output, event, log nor admin page shows it. Without a usable key the Hub still starts, and keeping a password is refused
with ``email_inbox.credentials_unavailable``.
"""

import binascii

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.utils.translation import gettext_lazy as _
from live.errors import OperationError

UNAVAILABLE = _("Email accounts cannot be connected right now.")


class CredentialsUnavailable(OperationError):
    """This server cannot keep or open a password: no usable key, or one that cannot open what was kept."""

    status = 503
    code = "email_inbox.credentials_unavailable"

    def __init__(self) -> None:
        super().__init__(str(UNAVAILABLE))


def _fernet() -> Fernet:
    key = str(getattr(settings, "EMAIL_INBOX_CREDENTIALS_KEY", "") or "").strip()
    try:
        return Fernet(key)
    except ValueError, TypeError, binascii.Error:
        raise CredentialsUnavailable() from None


def seal(password: str) -> str:
    """``password`` encrypted, as text."""
    return _fernet().encrypt(password.encode()).decode()


def unseal(token: str) -> str:
    """The password ``seal`` kept."""
    fernet = _fernet()
    try:
        return fernet.decrypt(token.encode()).decode()
    except InvalidToken, ValueError, UnicodeDecodeError:
        raise CredentialsUnavailable() from None
