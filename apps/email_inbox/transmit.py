"""Handing an email to an account's own servers, outside any transaction: sending it by its SMTP server, and keeping a
copy in a folder of its mailbox by IMAP (``APPEND``, the one write the Hub makes in a mailbox); or another way of
handing it over (``carried``: Microsoft Graph). What the server answered comes back as an ``Outcome``, never raised:
whoever calls it records it in a transaction of its own."""

from collections.abc import Callable
from dataclasses import dataclass

from django.core.mail import EmailMessage
from imapclient import SEEN
from imapclient.imapclient import SENT as SENT_USE

from apps.email_inbox import mailserver
from apps.email_inbox.mailserver import Endpoint, MailServerError

#: The server took it.
DONE = "done"
#: The server answered and refused it, for good.
REFUSED = "refused"
#: The server could not be reached or said to try later: whether it took the email is not known.
NO_ANSWER = "no_answer"
#: The server refused the account's password.
PASSWORD_REJECTED = "password_rejected"
#: The mailbox has no sent folder to keep the copy in.
NOWHERE = "nowhere"
#: Something the email carries is no longer where it was (a file of a forwarded email): it cannot leave.
GONE = "gone"

#: ``keep`` into the mailbox's sent folder, whatever its name (its special use, else the usual names).
SENT_FOLDER = ""

_KINDS = {
    mailserver.PasswordRejected: PASSWORD_REJECTED,
    mailserver.Refused: REFUSED,
    mailserver.Unreachable: NO_ANSWER,
}


@dataclass(frozen=True)
class Outcome:
    kind: str
    #: What the server said, or why it could not be reached.
    said: str = ""


def failed(failure: MailServerError) -> Outcome:
    kind = next((kind for error, kind in _KINDS.items() if isinstance(failure, error)), NO_ANSWER)
    return Outcome(kind, failure.message[:500])


def carried(hand: Callable[[], None]) -> Outcome:
    """What ``hand``, another way of handing an email over (Microsoft Graph), answered."""
    try:
        hand()
    except MailServerError as failure:
        return failed(failure)
    return Outcome(DONE)


def send(endpoint: Endpoint, password: str, message: EmailMessage) -> Outcome:
    """Send ``message`` by the SMTP server at ``endpoint``, logged in with ``password``."""
    backend = mailserver.smtp_backend(endpoint, password)
    try:
        with mailserver.smtp_errors():
            taken = backend.send_messages([message])
    except MailServerError as failure:
        return failed(failure)
    return Outcome(DONE) if taken else Outcome(REFUSED)


def keep(endpoint: Endpoint, password: str, raw: bytes, folder: str) -> Outcome:
    """Append ``raw`` to ``folder`` of the mailbox at ``endpoint`` (``SENT_FOLDER``: its sent folder), read already."""
    try:
        with mailserver.imap(endpoint, password) as client:
            name = folder or client.find_special_folder(SENT_USE)
            if not name:
                return Outcome(NOWHERE)
            client.append(name, raw, flags=(SEEN,))
    except MailServerError as failure:
        return failed(failure)
    return Outcome(DONE)
