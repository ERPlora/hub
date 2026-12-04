"""How the Hub talks to an account's own mail servers: IMAP to read, SMTP to send, and the try of both before an
account is connected or corrected.

Every connection verifies the server's certificate (``ssl.create_default_context()``), and nothing here runs inside a
transaction: whoever calls it does so before the first statement of its operation, or after the COMMIT. A server fails
in one of three ways, each carrying what the server said or why it could not be reached:

- ``PasswordRejected``: it refused the login (a changed password, a deleted app password);
- ``Unreachable``: it could not be reached, or it said to try later (DNS, connection, wait, TLS, a 4xx of SMTP, IMAP's
  ``[UNAVAILABLE]``);
- ``Refused``: it answered and refused (a 5xx of SMTP, an IMAP ``NO`` or ``BAD`` other than the login's).
"""

import ast
import imaplib
import re
import smtplib
import ssl
from collections.abc import Iterator
from contextlib import contextmanager, suppress
from dataclasses import dataclass

from django.core.mail.backends.smtp import EmailBackend
from imapclient import IMAPClient
from imapclient.exceptions import LoginError

from apps.email_inbox import credentials
from apps.email_inbox.models import Security

#: imaplib's error text is the repr of the server's bytes: ``b'[AUTHENTICATIONFAILED] Invalid credentials'``.
_BYTES_REPR = re.compile(r"""^b(['"]).*\1$""", re.DOTALL)
#: How Django's errors name the backend of an account's SMTP server.
MAILER_ALIAS = "email_inbox"
#: A response code before the server's words (``[AUTHENTICATIONFAILED]``, ``[NONEXISTENT]``).
_RESPONSE_CODE = re.compile(r"^\[[^\]]*\]\s*")


@dataclass(frozen=True)
class Endpoint:
    host: str
    port: int
    security: str  # Security.SSL or Security.STARTTLS
    username: str


class MailServerError(Exception):
    """A mail server failed; ``message`` is what it said, or why it could not be reached."""

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


class PasswordRejected(MailServerError):
    """The server refused the login."""


class Unreachable(MailServerError):
    """The server could not be reached (DNS, connection, wait, TLS), or it said to try later."""


class Refused(MailServerError):
    """The server answered and refused."""


def incoming(account) -> Endpoint:
    return Endpoint(account.imap_host, account.imap_port, account.imap_security, account.imap_username)


def outgoing(account) -> Endpoint:
    return Endpoint(account.smtp_host, account.smtp_port, account.smtp_security, account.smtp_username)


def password_of(account) -> str:
    return credentials.unseal(account.password_token)


def _reason(error: OSError) -> str:
    return str(error) or type(error).__name__


def _server_text(error: Exception) -> str:
    """What the server said, without imaplib's wrapping (``select failed: …``, the repr of bytes) nor its response
    code."""
    text = str(error).split(" failed: ", 1)[-1].strip()
    if _BYTES_REPR.match(text):
        text = ast.literal_eval(text).decode(errors="replace")
    return _RESPONSE_CODE.sub("", text).strip() or text


@contextmanager
def _imap_errors() -> Iterator[None]:
    try:
        yield
    except LoginError as error:
        # RFC 5530: [UNAVAILABLE] is the server unable to check the login now, not a wrong password.
        failure = Unreachable if "[UNAVAILABLE]" in str(error).upper() else PasswordRejected
        raise failure(_server_text(error)) from error
    except imaplib.IMAP4.abort as error:
        raise Unreachable(_server_text(error)) from error
    except imaplib.IMAP4.error as error:
        raise Refused(_server_text(error)) from error
    except OSError as error:
        raise Unreachable(_reason(error)) from error


def _logged_in(endpoint: Endpoint, password: str, timeout: float) -> IMAPClient:
    client = IMAPClient(
        endpoint.host,
        endpoint.port,
        ssl=endpoint.security == Security.SSL,
        ssl_context=ssl.create_default_context(),
        timeout=timeout,
    )
    # Internal dates with their own offset: imapclient's normalising moves them by today's daylight saving.
    client.normalise_times = False
    try:
        if endpoint.security == Security.STARTTLS:
            client.starttls(ssl.create_default_context())
        client.login(endpoint.username, password)
    except BaseException:
        with suppress(OSError):
            client.shutdown()
        raise
    return client


def _log_out(client: IMAPClient) -> None:
    try:
        client.logout()
    except imaplib.IMAP4.error, OSError:
        with suppress(OSError):
            client.shutdown()


@contextmanager
def imap(endpoint: Endpoint, password: str, *, timeout: float = 30) -> Iterator[IMAPClient]:
    """An IMAP session logged in to ``endpoint``, logged out at the end; what the server fails with inside it is one
    of this module's errors, and anything else goes through as it is."""
    with _imap_errors():
        client = _logged_in(endpoint, password, timeout)
    try:
        with _imap_errors():
            yield client
    finally:
        _log_out(client)


def smtp_backend(endpoint: Endpoint, password: str, *, timeout: float = 30) -> EmailBackend:
    """Django's SMTP backend for ``endpoint``, not opened yet; send through it inside ``smtp_errors()``."""
    # An account's server is no mailer of the settings (``MAILERS``): the alias only names it in Django's errors, and
    # keeps the backend from reading the settings' own server.
    return EmailBackend(
        alias=MAILER_ALIAS,
        host=endpoint.host,
        port=endpoint.port,
        username=endpoint.username,
        password=password,
        use_ssl=endpoint.security == Security.SSL,
        use_tls=endpoint.security == Security.STARTTLS,
        timeout=timeout,
    )


def _decoded(reply: bytes | str) -> str:
    return reply.decode(errors="replace") if isinstance(reply, bytes) else str(reply)


def _recipients_refused(error: smtplib.SMTPRecipientsRefused) -> MailServerError:
    text = "; ".join(f"{address}: {_decoded(reply)}" for address, (_code, reply) in error.recipients.items())
    permanent = any(code >= 500 for code, _reply in error.recipients.values())
    return (Refused if permanent else Unreachable)(text)


@contextmanager
def smtp_errors() -> Iterator[None]:
    """What an SMTP server fails with, as this module's errors: a 5xx is refused, a 4xx is to try later."""
    try:
        yield
    except smtplib.SMTPAuthenticationError as error:
        raise PasswordRejected(_decoded(error.smtp_error)) from error
    except smtplib.SMTPRecipientsRefused as error:
        raise _recipients_refused(error) from error
    except smtplib.SMTPResponseException as error:
        raise (Refused if error.smtp_code >= 500 else Unreachable)(_decoded(error.smtp_error)) from error
    except smtplib.SMTPServerDisconnected as error:
        raise Unreachable(_reason(error)) from error
    except smtplib.SMTPException as error:
        raise Refused(str(error)) from error
    except OSError as error:
        raise Unreachable(_reason(error)) from error


def probe(incoming: Endpoint, outgoing: Endpoint, password: str) -> None:
    """Log in to both servers with ``password``, and out again; what fails is one of this module's errors."""
    with imap(incoming, password):
        pass
    backend = smtp_backend(outgoing, password)
    with smtp_errors():
        try:
            backend.open()
        finally:
            backend.close()
