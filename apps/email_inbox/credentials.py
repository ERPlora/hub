"""The passwords of the connected accounts, sealed by the platform's ``base.sealing`` under
``settings.EMAIL_INBOX_CREDENTIALS_KEY`` (Secrets Manager in AWS; never in the code).

Only ``unseal`` gives a password back, and only to talk to the account's own server (``mailserver.password_of``): no
output, event, log nor admin page shows it. Without a usable key the Hub still starts, and keeping a password is refused
with ``email_inbox.credentials_unavailable``.
"""

from django.utils.translation import gettext_lazy as _
from live.errors import OperationError

from base import sealing

UNAVAILABLE = _("Email accounts cannot be connected right now.")


class CredentialsUnavailable(OperationError):
    """This server cannot keep or open a password: no usable key, or one that cannot open what was kept."""

    status = 503
    code = "email_inbox.credentials_unavailable"

    def __init__(self) -> None:
        super().__init__(str(UNAVAILABLE))


KEY = "EMAIL_INBOX_CREDENTIALS_KEY"


def seal(password: str) -> str:
    """``password`` encrypted, as text."""
    try:
        return sealing.seal(password, key_name=KEY)
    except sealing.Unavailable:
        raise CredentialsUnavailable() from None


def unseal(token: str) -> str:
    """The password ``seal`` kept."""
    try:
        return sealing.open_value(token, key_name=KEY)
    except sealing.Unavailable, sealing.Unreadable:
        raise CredentialsUnavailable() from None
