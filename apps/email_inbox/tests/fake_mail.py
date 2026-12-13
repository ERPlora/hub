"""Fake mail servers for the inbox's tests: an IMAP4rev1 server and an SMTP server on this machine, over TLS, with the
mailboxes kept in memory. Never a real account.

How the Hub comes to trust them. The Hub always verifies a mail server's certificate (``ssl.create_default_context()``),
and nothing here changes that in production. The fake servers present a certificate signed by an authority made for the
test session; ``ca-bundle.pem`` holds that authority plus the usual public ones (certifi's). OpenSSL reads the
``SSL_CERT_FILE`` environment variable each time a default context loads its trust, so:

- in pytest, the ``fake_mail`` fixture points ``SSL_CERT_FILE`` at the bundle for the length of the test, and the Hub's
  own code runs as it does in production;
- on its own, for the browser tests, the bundle is written into ``--state-dir`` and the Hub that those tests start is
  given ``SSL_CERT_FILE=<state-dir>/ca-bundle.pem``.

The Hub never connects to an address that is not a public internet address, and these servers listen on this machine.
``EMAIL_INBOX_TRUSTED_ADDRESSES`` lets this machine's address through, a setting never read from the environment: the
``fake_mail`` fixture sets it in pytest, and ``config.settings_e2e`` (the browser tests' Hub runs with it) sets it there.

On its own::

    uv run python -m apps.email_inbox.tests.fake_mail --imap-port 1993 --smtp-port 1465 \\
        --user dir@domain.example:password --state-dir /tmp/fake-mail

It serves IMAP and SMTP over SSL/TLS (``--imap-starttls-port`` and ``--smtp-starttls-port`` give their STARTTLS ones),
and with ``--microsoft-port`` the fake Microsoft too (``fake_microsoft_server``), with the same certificate; it
writes ``ready`` once it listens, takes each ``seed/<address>/<folder>/*.eml`` dropped into the state folder as a new
message of that folder (and deletes the file), and writes what its SMTP server takes into ``received/``.

What the IMAP server does and refuses, in ``fake_imap``.
"""

import argparse
import datetime as dt
import ipaddress
import json
import signal
import socket
import ssl
import threading
from dataclasses import dataclass
from email import message_from_bytes, policy
from email.message import EmailMessage
from pathlib import Path
from typing import NamedTuple

import certifi
import pytest
from aiosmtpd.controller import Controller
from aiosmtpd.smtp import AuthResult, LoginPassword
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

from apps.email_inbox.tests.fake_imap import HOST, Command, FakeImap, Mailbox, MailStore
from apps.email_inbox.tests.fake_microsoft_server import FakeMicrosoftServer


# The certificate


@dataclass(frozen=True)
class Certificate:
    """The session's authority and the servers' certificate signed by it, as files in ``directory``."""

    directory: Path

    @property
    def bundle(self) -> Path:
        """The authority plus the public ones: what ``SSL_CERT_FILE`` points at."""
        return self.directory / "ca-bundle.pem"

    def server_context(self) -> ssl.SSLContext:
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(self.directory / "server.pem", self.directory / "server-key.pem")
        return context


def _name(common_name: str) -> x509.Name:
    return x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, common_name)])


def _key_usage(*, signs_certificates: bool) -> x509.KeyUsage:
    return x509.KeyUsage(
        digital_signature=not signs_certificates,
        content_commitment=False,
        key_encipherment=False,
        data_encipherment=False,
        key_agreement=False,
        key_cert_sign=signs_certificates,
        crl_sign=signs_certificates,
        encipher_only=False,
        decipher_only=False,
    )


def _builder(subject: str, issuer: str, key) -> x509.CertificateBuilder:
    now = dt.datetime.now(dt.UTC)
    return (
        x509.CertificateBuilder()
        .subject_name(_name(subject))
        .issuer_name(_name(issuer))
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now - dt.timedelta(days=1))
        .not_valid_after(now + dt.timedelta(days=30))
        .add_extension(x509.SubjectKeyIdentifier.from_public_key(key.public_key()), critical=False)
    )


def make_certificate(directory: Path) -> Certificate:
    """A new authority and a certificate for ``localhost`` and ``127.0.0.1`` signed by it, written to ``directory``
    (strict enough for the default context's ``VERIFY_X509_STRICT``)."""
    authority_key, server_key = ec.generate_private_key(ec.SECP256R1()), ec.generate_private_key(ec.SECP256R1())
    authority_name = "Fake mail test authority"
    authority = (
        _builder(authority_name, authority_name, authority_key)
        .add_extension(x509.BasicConstraints(ca=True, path_length=None), critical=True)
        .add_extension(_key_usage(signs_certificates=True), critical=True)
        .sign(authority_key, hashes.SHA256())
    )
    names = [x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address(HOST))]
    server = (
        _builder("localhost", authority_name, server_key)
        .add_extension(x509.SubjectAlternativeName(names), critical=False)
        .add_extension(x509.BasicConstraints(ca=False, path_length=None), critical=True)
        .add_extension(_key_usage(signs_certificates=False), critical=True)
        .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.SERVER_AUTH]), critical=False)
        .add_extension(x509.AuthorityKeyIdentifier.from_issuer_public_key(authority_key.public_key()), critical=False)
        .sign(authority_key, hashes.SHA256())
    )
    directory.mkdir(parents=True, exist_ok=True)
    authority_pem = authority.public_bytes(serialization.Encoding.PEM)
    (directory / "server.pem").write_bytes(server.public_bytes(serialization.Encoding.PEM))
    key = server_key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
    )
    (directory / "server-key.pem").write_bytes(key)
    (directory / "ca-bundle.pem").write_bytes(authority_pem + b"\n" + Path(certifi.where()).read_bytes())
    return Certificate(directory)



@dataclass(frozen=True)
class Received:
    """One email the SMTP server took."""

    login: str | None
    mail_from: str
    recipients: list[str]
    data: bytes

    @property
    def message(self) -> EmailMessage:
        return message_from_bytes(self.data, policy=policy.default)


# SMTP


class _Login(NamedTuple):
    login: bytes


class _SmtpHandler:
    """What the SMTP listeners share: the users' logins, what they took and what they refuse."""

    def __init__(self, store: MailStore):
        self.store = store
        self.received: list[Received] = []
        self.rejected: dict[str, str] = {}
        self.refusal: str | None = None

    async def handle_MAIL(self, server, session, envelope, address, mail_options):
        if not session.authenticated:
            return "530 5.7.0 Authentication required"
        envelope.mail_from = address
        envelope.mail_options.extend(mail_options)
        return "250 OK"

    async def handle_RCPT(self, server, session, envelope, address, rcpt_options):
        refusal = self.rejected.get(address.lower())
        if refusal:
            return refusal
        envelope.rcpt_tos.append(address)
        return "250 OK"

    async def handle_DATA(self, server, session, envelope):
        login = session.login_data.decode() if session.login_data else None
        with self.store.lock:
            self.received.append(Received(login, envelope.mail_from, list(envelope.rcpt_tos), envelope.content))
        return "250 Message accepted for delivery"

    def authenticate(self, server, session, envelope, mechanism, auth_data) -> AuthResult:
        if self.refusal:
            return AuthResult(success=False, handled=False, message=self.refusal)
        if not isinstance(auth_data, LoginPassword):
            return AuthResult(success=False, handled=False)
        mailbox = self.store.login(auth_data.login.decode(), auth_data.password.decode())
        # Only the login is kept for the session: aiosmtpd logs what it keeps.
        return AuthResult(success=mailbox is not None, handled=False, auth_data=_Login(auth_data.login))


class _ListeningController(Controller):
    """aiosmtpd's controller serving on a socket that already listens, so the port is the server's from the moment it
    is made: one chosen, let go and bound again at start could be taken by another process in between."""

    def __init__(self, handler, listener: socket.socket, **kwargs):
        super().__init__(handler, hostname=HOST, port=listener.getsockname()[1], **kwargs)
        self._listener = listener

    def _create_server(self):
        return self.loop.create_server(self._factory_invoker, sock=self._listener, ssl=self.ssl_context)


class FakeSmtp:
    """An SMTP server on ``HOST`` that asks for a login: TLS from the start (``ssl``) or after ``STARTTLS``."""

    def __init__(self, handler: _SmtpHandler, context: ssl.SSLContext, security: str, port: int = 0):
        listener = socket.create_server((HOST, port))
        self.host, self.port, self.security = HOST, listener.getsockname()[1], security
        tls = {"ssl_context": context} if security == "ssl" else {"tls_context": context, "require_starttls": True}
        # aiosmtpd only counts STARTTLS as encryption: on a TLS-from-the-start port it would refuse every login. The
        # login a real server asks before taking mail is asked by the handler (``handle_MAIL``).
        self._controller = _ListeningController(
            handler,
            listener,
            server_hostname="localhost",
            authenticator=handler.authenticate,
            auth_require_tls=security == "starttls",
            **tls,
        )

    def start(self) -> None:
        self._controller.start()

    def stop(self) -> None:
        self._controller.stop()


# Both, for a test


class FakeMail:
    """The IMAP and SMTP servers of every security, sharing their users: what a test of the inbox talks to."""

    def __init__(self, certificate: Certificate, *, imap_port=0, smtp_port=0, imap_starttls_port=0, smtp_starttls_port=0):
        self.store = MailStore()
        context = certificate.server_context()
        self.imap = FakeImap(self.store, context, "ssl", imap_port)
        self.imap_starttls = FakeImap(self.store, context, "starttls", imap_starttls_port)
        self._smtp = _SmtpHandler(self.store)
        self.smtp = FakeSmtp(self._smtp, context, "ssl", smtp_port)
        self.smtp_starttls = FakeSmtp(self._smtp, context, "starttls", smtp_starttls_port)

    @property
    def servers(self) -> tuple:
        return self.imap, self.imap_starttls, self.smtp, self.smtp_starttls

    def start(self) -> "FakeMail":
        for server in self.servers:
            server.start()
        return self

    def stop(self) -> None:
        for server in self.servers:
            server.stop()

    def add_user(self, address: str, password: str) -> Mailbox:
        """A mailbox for ``address``, whose IMAP and SMTP logins take ``password``."""
        with self.store.lock:
            mailbox = self.store.users[address.lower()] = Mailbox(password, self.store.lock)
        return mailbox

    def mailbox(self, address: str) -> Mailbox:
        return self.store.users[address.lower()]

    @property
    def commands(self) -> list[Command]:
        with self.store.lock:
            return list(self.store.commands)

    def changes(self) -> list[Command]:
        """The IMAP commands that would have changed a mailbox: the Hub never sends one."""
        return [command for command in self.commands if command.changes]

    @property
    def received(self) -> list[Received]:
        with self.store.lock:
            return list(self._smtp.received)

    def refuse_imap_login(self, reply: str | None) -> None:
        """Answer every IMAP login ``NO <reply>`` (``None`` goes back to checking the password)."""
        self.store.login_refusal = reply

    def refuse_smtp_login(self, reply: str | None) -> None:
        """Answer every SMTP login with ``reply`` (``None`` goes back to checking the password)."""
        self._smtp.refusal = reply

    def reject_recipient(self, address: str, reply: str = "550 5.1.1 Recipient address rejected") -> None:
        self._smtp.rejected[address.lower()] = reply

    def account_fields(self, address: str, security: str = "ssl") -> dict:
        """The server fields of an ``Account`` (or of a connect form) for ``address`` on these servers."""
        imap, smtp = (self.imap, self.smtp) if security == "ssl" else (self.imap_starttls, self.smtp_starttls)
        return {
            "imap_host": imap.host,
            "imap_port": imap.port,
            "imap_security": security,
            "imap_username": address,
            "smtp_host": smtp.host,
            "smtp_port": smtp.port,
            "smtp_security": security,
            "smtp_username": address,
        }


@pytest.fixture(scope="session")
def fake_mail_certificate(tmp_path_factory) -> Certificate:
    return make_certificate(tmp_path_factory.mktemp("fake-mail"))


@pytest.fixture
def fake_mail(fake_mail_certificate, monkeypatch, settings):
    """Both fake servers, started; the default TLS context trusts them, and the Hub connects to this machine's address,
    until the test ends."""
    monkeypatch.setenv("SSL_CERT_FILE", str(fake_mail_certificate.bundle))
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = [HOST, "::1"]
    mail = FakeMail(fake_mail_certificate).start()
    yield mail
    mail.stop()


# On its own, for the browser tests


def _arguments(argv: list[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(prog="fake_mail", description="Fake IMAP and SMTP servers for the browser tests.")
    parser.add_argument("--imap-port", type=int, required=True)
    parser.add_argument("--smtp-port", type=int, required=True)
    parser.add_argument("--imap-starttls-port", type=int, default=0)
    parser.add_argument("--smtp-starttls-port", type=int, default=0)
    parser.add_argument("--user", action="append", default=[], help="address:password, once per mailbox")
    parser.add_argument("--microsoft-port", type=int, default=None, help="also serve the fake Microsoft there")
    parser.add_argument("--state-dir", type=Path, required=True)
    return parser.parse_args(argv)


def _take_seeds(mail: FakeMail, seeds: Path) -> None:
    """Each ``<address>/<folder>/*.eml`` (write it under another name and rename it) becomes a message of that folder."""
    for path in sorted(seeds.glob("*/*/*.eml")):
        mailbox = mail.store.users.get(path.parent.parent.name.lower())
        folder = mailbox.folder(path.parent.name) if mailbox else None
        if folder is not None:
            mailbox.add(folder.name, path.read_bytes())
            path.unlink()


def _write_received(mail: FakeMail, folder: Path, written: int) -> int:
    received = mail.received
    for number, message in enumerate(received[written:], start=written + 1):
        (folder / f"{number:04d}.eml").write_bytes(message.data)
    return len(received)


def main(argv: list[str] | None = None) -> None:
    arguments = _arguments(argv)
    state: Path = arguments.state_dir
    (state / "ready").unlink(missing_ok=True)
    for folder in (state / "seed", state / "received"):
        folder.mkdir(parents=True, exist_ok=True)
    ports = {"imap_port": arguments.imap_port, "smtp_port": arguments.smtp_port}
    ports |= {"imap_starttls_port": arguments.imap_starttls_port, "smtp_starttls_port": arguments.smtp_starttls_port}
    certificate = make_certificate(state)
    mail = FakeMail(certificate, **ports).start()
    for user in arguments.user:
        address, _, password = user.partition(":")
        mail.add_user(address, password)
    listening = dict(zip(("imap", "imap_starttls", "smtp", "smtp_starttls"), (s.port for s in mail.servers), strict=True))
    microsoft = None
    if arguments.microsoft_port is not None:
        microsoft = FakeMicrosoftServer(certificate.server_context(), arguments.microsoft_port).start()
        listening["microsoft"] = microsoft.port
    (state / "ready.tmp").write_text(json.dumps(listening))
    (state / "ready.tmp").rename(state / "ready")
    print(f"Fake mail listening on {listening}; SSL_CERT_FILE={state / 'ca-bundle.pem'}", flush=True)
    stop = threading.Event()
    signal.signal(signal.SIGTERM, lambda *_: stop.set())
    written = 0
    try:
        while not stop.wait(0.2):
            _take_seeds(mail, state / "seed")
            written = _write_received(mail, state / "received", written)
    except KeyboardInterrupt:
        pass
    finally:
        mail.stop()
        if microsoft is not None:
            microsoft.stop()


if __name__ == "__main__":
    main()
