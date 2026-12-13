"""How the Hub talks to an account's own mail servers: IMAP to read, SMTP to send, the try of both before an account is
connected or corrected, and whether a server answers as one at all (a domain's usual names, while its settings are
looked for).

Every connection verifies the server's certificate (``ssl.create_default_context()``), and nothing here runs inside a
transaction: whoever calls it does so before the first statement of its operation, or after the COMMIT. A business
writes its servers, so a connection only goes to a public internet address: the host is resolved once, every address it
gives is checked (``base.outbound_address``) and the connection goes to the checked one, the certificate still checked
by the host's name. A server fails in one of three ways, each carrying what the server said or why it could not be
reached:

- ``PasswordRejected``: it refused the login (a changed password, a deleted app password);
- ``Unreachable``: it could not be reached, or it said to try later (DNS, connection, wait, TLS, a 4xx of SMTP, IMAP's
  ``[UNAVAILABLE]``);
- ``Refused``: it answered and refused (a 5xx of SMTP, an IMAP ``NO`` or ``BAD`` other than the login's).

``ServerNotAllowed``, a host that is not a public internet address, is an ``Unreachable`` with our own words.
"""

import ast
import imaplib
import re
import smtplib
import socket
import ssl
from collections.abc import Iterator
from contextlib import contextmanager, suppress
from dataclasses import dataclass
from functools import partial

from django.conf import settings
from django.core.mail.backends.smtp import EmailBackend
from django.utils.translation import gettext_lazy as _
from imapclient import IMAPClient
from imapclient.exceptions import LoginError

from apps.email_inbox import credentials
from apps.email_inbox.models import Security
from base import outbound_address

#: imaplib's error text is the repr of the server's bytes: ``b'[AUTHENTICATIONFAILED] Invalid credentials'``.
_BYTES_REPR = re.compile(r"""^b(['"]).*\1$""", re.DOTALL)
#: How Django's errors name the backend of an account's SMTP server.
MAILER_ALIAS = "email_inbox"
#: Why a server whose host is not a public internet address is never connected to.
NOT_PUBLIC = _("That server cannot be used: it is not a public internet address.")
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


class ServerNotAllowed(Unreachable):
    """The server's host is not a public internet address: nothing connects to it, and it is taken as a server that
    does not answer, with our own words for why (never what a service of the inside would say)."""

    def __init__(self, host: str):
        super().__init__(str(NOT_PUBLIC))
        self.host = host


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


def server_address(host: str, port: int) -> str:
    """The address to connect to for ``host``, resolved once: ``ServerNotAllowed`` unless every address it gives is a
    public internet address (or one of ``EMAIL_INBOX_TRUSTED_ADDRESSES``, the tests' fake servers), ``OSError`` if the
    name cannot be resolved."""
    trusted = {str(item) for item in getattr(settings, "EMAIL_INBOX_TRUSTED_ADDRESSES", None) or []}
    try:
        return outbound_address.checked(host, port, trusted)
    except outbound_address.NotPublic:
        raise ServerNotAllowed(host) from None


class _CheckedIMAP4(imaplib.IMAP4):
    """imaplib's session on a socket to the checked ``address``; ``host``, the server's name, is what TLS checks the
    certificate by, now (``tls``) or after STARTTLS."""

    def __init__(self, host: str, port: int, address: str, tls: ssl.SSLContext | None, timeout: float | None):
        self._address, self._tls = address, tls
        super().__init__(host, port, timeout)

    def _create_socket(self, timeout):
        sock = socket.create_connection((self._address, self.port), timeout)
        return self._tls.wrap_socket(sock, server_hostname=self.host) if self._tls else sock


class _CheckedIMAPClient(IMAPClient):
    """``IMAPClient`` connected to the checked address of ``endpoint``'s host. It takes no socket of its own, so the
    session it would open is opened here."""

    def __init__(self, endpoint: Endpoint, timeout: float):
        self._address = server_address(endpoint.host, endpoint.port)
        super().__init__(
            endpoint.host,
            endpoint.port,
            ssl=endpoint.security == Security.SSL,
            ssl_context=ssl.create_default_context(),
            timeout=timeout,
        )

    def _create_IMAP4(self) -> imaplib.IMAP4:
        tls = self.ssl_context if self.ssl else None
        return _CheckedIMAP4(self.host, self.port, self._address, tls, self._timeout.connect)


def _logged_in(endpoint: Endpoint, password: str, timeout: float) -> IMAPClient:
    client = _CheckedIMAPClient(endpoint, timeout)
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


class _CheckedSMTP(smtplib.SMTP):
    """smtplib's session on a socket to the checked ``address``; its ``_host``, the server's name, is what TLS checks
    the certificate by (``SMTP_SSL`` and STARTTLS alike)."""

    def __init__(self, *args, address: str, **kwargs):
        self._address = address
        super().__init__(*args, **kwargs)

    def _get_socket(self, host, port, timeout):
        return super()._get_socket(self._address, port, timeout)


class _CheckedSMTPSSL(_CheckedSMTP, smtplib.SMTP_SSL):
    """``_CheckedSMTP`` over TLS from the start."""


class _CheckedBackend(EmailBackend):
    """Django's SMTP backend whose session goes to the checked address of its host, resolved as it opens."""

    @property
    def connection_class(self):
        session = _CheckedSMTPSSL if self.use_ssl else _CheckedSMTP
        return partial(session, address=server_address(self.host, self.port))


def smtp_backend(endpoint: Endpoint, password: str, *, timeout: float = 30) -> EmailBackend:
    """Django's SMTP backend for ``endpoint``, not opened yet; send through it inside ``smtp_errors()``."""
    # An account's server is no mailer of the settings (``MAILERS``): the alias only names it in Django's errors, and
    # keeps the backend from reading the settings' own server.
    return _CheckedBackend(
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


def imap_answers(endpoint: Endpoint, *, timeout: float) -> bool:
    """Whether ``endpoint`` greets as an IMAP server over TLS, its certificate checked by its name; nobody logs in."""
    try:
        with _imap_errors():
            client = _CheckedIMAPClient(endpoint, timeout)
            try:
                if endpoint.security == Security.STARTTLS:
                    client.starttls(ssl.create_default_context())
            finally:
                with suppress(OSError):
                    client.shutdown()
    except MailServerError:
        return False
    return True


def smtp_answers(endpoint: Endpoint, *, timeout: float) -> bool:
    """Whether ``endpoint`` greets as an SMTP server over TLS, its certificate checked by its name; nobody logs in."""
    backend = smtp_backend(endpoint, "", timeout=timeout)
    try:
        with smtp_errors():
            try:
                backend.open()
            finally:
                backend.close()
    except MailServerError:
        return False
    return True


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
