"""How the Hub talks to an account's own servers: where each one is, the password it opens, an IMAP session that logs
in and out, Django's SMTP backend for the account, the try of both before connecting, and the three ways a server can
fail, each with what the server said. Always against the fake servers of ``fake_mail``, over TLS the Hub verifies."""

import datetime as dt
import socket
import threading
from contextlib import contextmanager, suppress
from dataclasses import replace

import pytest
from django.core.mail import EmailMessage

from apps.email_inbox import credentials, mailserver
from apps.email_inbox.mailserver import Endpoint, PasswordRejected, Refused, ServerNotAllowed, Unreachable
from apps.email_inbox.models import Account
from apps.email_inbox.tests.conftest import PUBLIC
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
OCT_15 = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)


def endpoints(fake_mail, security: str = "ssl") -> tuple[Endpoint, Endpoint]:
    fields = fake_mail.account_fields(ADDRESS, security=security)
    return (
        Endpoint(fields["imap_host"], fields["imap_port"], security, ADDRESS),
        Endpoint(fields["smtp_host"], fields["smtp_port"], security, ADDRESS),
    )


def closed_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


# Where each server is, and the password


def test_an_account_says_where_its_servers_are_and_opens_its_password():
    account = Account(
        address=ADDRESS,
        imap_host="imap.salon.example",
        imap_port=993,
        imap_security="ssl",
        imap_username="citas",
        smtp_host="smtp.salon.example",
        smtp_port=587,
        smtp_security="starttls",
        smtp_username="citas@salon.example",
        password_token=credentials.seal(PASSWORD),
    )
    assert mailserver.incoming(account) == Endpoint("imap.salon.example", 993, "ssl", "citas")
    assert mailserver.outgoing(account) == Endpoint("smtp.salon.example", 587, "starttls", "citas@salon.example")
    assert mailserver.password_of(account) == PASSWORD


# IMAP


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_an_imap_session_is_logged_in_and_logs_out_at_the_end(fake_mail, mailbox, security):
    incoming, _outgoing = endpoints(fake_mail, security)
    with mailserver.imap(incoming, PASSWORD) as client:
        assert client.select_folder("INBOX", readonly=True)[b"EXISTS"] == 0
    assert [command.name for command in fake_mail.commands][-3:] == ["LOGIN", "EXAMINE", "LOGOUT"]


def test_its_internal_dates_keep_their_own_offset(fake_mail, mailbox):
    uid = mailbox.add("INBOX", b"Subject: Cita\r\n\r\nHola\r\n", OCT_15)
    incoming, _outgoing = endpoints(fake_mail)
    with mailserver.imap(incoming, PASSWORD) as client:
        client.select_folder("INBOX", readonly=True)
        assert client.fetch([uid], ["INTERNALDATE"])[uid][b"INTERNALDATE"] == OCT_15


def test_a_refused_password_says_what_the_server_said(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(PasswordRejected) as refused, mailserver.imap(incoming, "old-password"):
        pass
    assert refused.value.message == "Invalid credentials (Failure)"


def test_a_login_the_server_cannot_check_now_is_not_a_wrong_password(fake_mail, mailbox):
    fake_mail.refuse_imap_login("[UNAVAILABLE] Temporary authentication failure")
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(Unreachable) as later, mailserver.imap(incoming, PASSWORD):
        pass
    assert later.value.message == "Temporary authentication failure"


def test_what_the_server_refuses_inside_the_session_is_refused(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(Refused) as refused, mailserver.imap(incoming, PASSWORD) as client:
        client.select_folder("Archive", readonly=True)
    assert refused.value.message == "Unknown mailbox"
    assert fake_mail.commands[-1].name == "LOGOUT"


def test_an_error_of_the_caller_goes_through_as_it_is(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(KeyError), mailserver.imap(incoming, PASSWORD):
        raise KeyError("not the server's")
    assert fake_mail.commands[-1].name == "LOGOUT"


def test_a_server_nobody_answers_on_is_unreachable(fake_mail):
    with pytest.raises(Unreachable) as unreachable, mailserver.imap(Endpoint("127.0.0.1", closed_port(), "ssl", ADDRESS), PASSWORD):
        pass
    assert unreachable.value.message


def test_a_server_that_never_answers_is_unreachable_once_the_wait_is_over(settings):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = ["127.0.0.1"]
    silent = socket.socket()
    silent.bind(("127.0.0.1", 0))
    silent.listen()
    try:
        endpoint = Endpoint("127.0.0.1", silent.getsockname()[1], "ssl", ADDRESS)
        with pytest.raises(Unreachable), mailserver.imap(endpoint, PASSWORD, timeout=0.5):
            pass
    finally:
        silent.close()


def test_a_certificate_the_hub_does_not_trust_is_unreachable(fake_mail, mailbox, monkeypatch):
    monkeypatch.delenv("SSL_CERT_FILE")
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(Unreachable) as unreachable, mailserver.imap(incoming, PASSWORD):
        pass
    assert "CERTIFICATE_VERIFY_FAILED" in unreachable.value.message


# SMTP


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_the_smtp_backend_sends_through_the_account_server(fake_mail, mailbox, security):
    _incoming, outgoing = endpoints(fake_mail, security)
    backend = mailserver.smtp_backend(outgoing, PASSWORD, timeout=5)
    assert backend.connection is None
    assert backend.send_messages([EmailMessage("Re: Cita", "El jueves a las 10.", ADDRESS, ["ana@cliente.example"])]) == 1
    [received] = fake_mail.received
    assert (received.login, received.recipients) == (ADDRESS, ["ana@cliente.example"])


def test_smtp_errors_say_whether_to_try_again(fake_mail, mailbox):
    _incoming, outgoing = endpoints(fake_mail)
    fake_mail.reject_recipient("nadie@cliente.example", "550 5.1.1 The email account does not exist")
    fake_mail.reject_recipient("lleno@cliente.example", "452 4.2.2 Mailbox full")
    backend = mailserver.smtp_backend(outgoing, PASSWORD)
    with pytest.raises(Refused) as refused, mailserver.smtp_errors():
        backend.send_messages([EmailMessage("Hola", "Texto", ADDRESS, ["nadie@cliente.example"])])
    with pytest.raises(Unreachable) as later, mailserver.smtp_errors():
        backend.send_messages([EmailMessage("Hola", "Texto", ADDRESS, ["lleno@cliente.example"])])
    assert refused.value.message == "nadie@cliente.example: 5.1.1 The email account does not exist"
    assert later.value.message == "lleno@cliente.example: 4.2.2 Mailbox full"


# Trying both before connecting


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_probe_logs_in_to_both_servers(fake_mail, mailbox, security):
    mailserver.probe(*endpoints(fake_mail, security), PASSWORD)
    assert "LOGIN" in [command.name for command in fake_mail.commands]


def test_probe_says_which_server_refused_the_password(fake_mail, mailbox):
    with pytest.raises(PasswordRejected) as imap_refused:
        mailserver.probe(*endpoints(fake_mail), "old-password")
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")
    with pytest.raises(PasswordRejected) as smtp_refused:
        mailserver.probe(*endpoints(fake_mail), PASSWORD)
    assert imap_refused.value.message == "Invalid credentials (Failure)"
    assert smtp_refused.value.message == "5.7.8 Username and Password not accepted"


def test_probe_of_an_outgoing_server_nobody_answers_on(fake_mail, mailbox):
    incoming, _outgoing = endpoints(fake_mail)
    with pytest.raises(Unreachable):
        mailserver.probe(incoming, Endpoint("127.0.0.1", closed_port(), "ssl", ADDRESS), PASSWORD)



# Whether a usual name is a mail server: it answers over TLS, its certificate checked, and nobody logs in


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_a_server_that_answers_over_tls_is_a_mail_server_and_nobody_logs_in(fake_mail, mailbox, security):
    incoming, outgoing = endpoints(fake_mail, security)
    assert mailserver.imap_answers(incoming, timeout=5) is True
    assert mailserver.smtp_answers(outgoing, timeout=5) is True
    assert "LOGIN" not in [command.name for command in fake_mail.commands]
    assert fake_mail.received == []


def test_a_server_nobody_answers_on_is_no_mail_server(fake_mail):
    nobody = Endpoint("127.0.0.1", closed_port(), "ssl", ADDRESS)
    assert (mailserver.imap_answers(nobody, timeout=1), mailserver.smtp_answers(nobody, timeout=1)) == (False, False)


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_a_server_that_never_greets_is_no_mail_server_once_the_short_wait_is_over(settings, security):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = ["127.0.0.1"]
    silent = socket.socket()
    silent.bind(("127.0.0.1", 0))
    silent.listen()
    try:
        endpoint = Endpoint("127.0.0.1", silent.getsockname()[1], security, ADDRESS)
        assert (mailserver.imap_answers(endpoint, timeout=0.5), mailserver.smtp_answers(endpoint, timeout=0.5)) == (
            False,
            False,
        )
    finally:
        silent.close()


def test_a_server_whose_certificate_the_hub_does_not_trust_is_no_mail_server(fake_mail, mailbox, monkeypatch):
    monkeypatch.delenv("SSL_CERT_FILE")
    incoming, outgoing = endpoints(fake_mail)
    assert (mailserver.imap_answers(incoming, timeout=5), mailserver.smtp_answers(outgoing, timeout=5)) == (False, False)


def test_a_server_that_only_talks_tls_is_no_mail_server_on_starttls(fake_mail, mailbox):
    incoming, outgoing = endpoints(fake_mail, "ssl")
    assert mailserver.imap_answers(replace(incoming, security="starttls"), timeout=0.5) is False
    assert mailserver.smtp_answers(replace(outgoing, security="starttls"), timeout=0.5) is False


def imap_without_starttls(line: bytes) -> bytes:
    tag, _, command = line.partition(b" ")
    if command.upper().startswith(b"CAPABILITY"):
        return b"* CAPABILITY IMAP4rev1\r\n" + tag + b" OK CAPABILITY completed\r\n"
    return tag + b" BAD Unknown command\r\n"


def smtp_without_starttls(line: bytes) -> bytes:
    return b"250-smtp.example\r\n250 SIZE 1000\r\n" if line.upper().startswith(b"EHLO") else b"250 OK\r\n"


@contextmanager
def plain_server(greeting: bytes, answer):
    """A server on this machine that greets in plain text and answers each line it gets with ``answer(line)``, never
    over TLS; its port."""
    listening = socket.create_server(("127.0.0.1", 0))

    def serve():
        with suppress(OSError):
            while True:
                conn, _ = listening.accept()
                with conn, conn.makefile("rb") as lines:
                    conn.sendall(greeting)
                    for line in lines:
                        conn.sendall(answer(line.strip()))

    threading.Thread(target=serve, daemon=True).start()
    try:
        yield listening.getsockname()[1]
    finally:
        listening.close()


def test_a_server_that_greets_in_plain_text_without_starttls_is_no_mail_server(settings):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = ["127.0.0.1"]
    with plain_server(b"* OK IMAP4rev1 ready\r\n", imap_without_starttls) as port:
        assert mailserver.imap_answers(Endpoint("127.0.0.1", port, "starttls", ADDRESS), timeout=2) is False
    with plain_server(b"220 smtp.example ESMTP\r\n", smtp_without_starttls) as port:
        assert mailserver.smtp_answers(Endpoint("127.0.0.1", port, "starttls", ADDRESS), timeout=2) is False


@pytest.mark.parametrize("host", ["127.0.0.1", "10.0.0.5", "169.254.169.254"])
def test_an_address_inside_is_never_knocked_on(host, settings, opened):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    endpoint = Endpoint(host, 993, "ssl", ADDRESS)
    assert (mailserver.imap_answers(endpoint, timeout=1), mailserver.smtp_answers(endpoint, timeout=1)) == (False, False)
    assert opened == []


# Only a public internet address: never the business's network, this machine nor the cloud


NOT_PUBLIC = "That server cannot be used: it is not a public internet address."


def resolving(monkeypatch, *answers: list[str]) -> list[str]:
    """The name server answers ``mail.salon.example`` and ``localhost`` with each of ``answers`` in turn, and fails
    once they run out; the names it was asked, in the list returned. Any other host resolves as it does."""
    real, left, asked = socket.getaddrinfo, list(answers), []

    def resolver(host, port, *args, **kwargs):
        if host not in ("mail.salon.example", "localhost"):
            return real(host, port, *args, **kwargs)
        asked.append(host)
        if not left:
            raise socket.gaierror(socket.EAI_NONAME, "a second answer, never asked for")
        return [(socket.AF_INET6 if ":" in a else socket.AF_INET, socket.SOCK_STREAM, 6, "", (a, port)) for a in left.pop(0)]

    monkeypatch.setattr(socket, "getaddrinfo", resolver)
    return asked


def refused_everywhere(endpoint: Endpoint) -> list[ServerNotAllowed]:
    """What reading, sending and trying ``endpoint`` (as both servers) fail with."""
    failures = []
    with pytest.raises(ServerNotAllowed) as reading, mailserver.imap(endpoint, PASSWORD):
        pass
    failures.append(reading.value)
    with pytest.raises(ServerNotAllowed) as sending, mailserver.smtp_errors():
        mailserver.smtp_backend(endpoint, PASSWORD).send_messages([EmailMessage("Hola", "Texto", ADDRESS, [ADDRESS])])
    failures.append(sending.value)
    with pytest.raises(ServerNotAllowed) as trying:
        mailserver.probe(endpoint, endpoint, PASSWORD)
    failures.append(trying.value)
    return failures


@pytest.mark.parametrize("host", ["127.0.0.1", "10.0.0.5", "169.254.169.254", "::1"])
def test_an_address_inside_is_never_connected_to(host, settings, opened):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    failures = refused_everywhere(Endpoint(host, 993, "ssl", ADDRESS))
    assert [(failure.message, failure.host) for failure in failures] == [(NOT_PUBLIC, host)] * 3
    assert all(isinstance(failure, Unreachable) for failure in failures)
    assert opened == []


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_this_machine_is_refused_even_with_the_fake_servers_there(fake_mail, mailbox, settings, opened, security):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    incoming, outgoing = endpoints(fake_mail, security)
    with pytest.raises(ServerNotAllowed):
        mailserver.probe(incoming, outgoing, PASSWORD)
    with pytest.raises(ServerNotAllowed), mailserver.smtp_errors():
        mailserver.smtp_backend(outgoing, PASSWORD).send_messages([EmailMessage("Hola", "Texto", ADDRESS, [ADDRESS])])
    assert (opened, fake_mail.commands, fake_mail.received) == ([], [], [])


def test_a_name_that_resolves_inside_is_refused(settings, monkeypatch, opened):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    resolving(monkeypatch, *[["10.0.0.5"]] * 3)
    assert [failure.host for failure in refused_everywhere(Endpoint("mail.salon.example", 993, "ssl", ADDRESS))] == [
        "mail.salon.example"
    ] * 3
    assert opened == []


def test_a_name_with_a_public_address_and_one_inside_is_refused_whole(settings, monkeypatch, opened):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    resolving(monkeypatch, *[[PUBLIC, "10.0.0.5"]] * 3)
    refused_everywhere(Endpoint("mail.salon.example", 993, "ssl", ADDRESS))
    assert opened == []


def test_a_name_nobody_knows_is_unreachable(monkeypatch, opened):
    resolving(monkeypatch)
    with pytest.raises(Unreachable) as unreachable, mailserver.imap(Endpoint("mail.salon.example", 993, "ssl", ADDRESS), PASSWORD):
        pass
    assert not isinstance(unreachable.value, ServerNotAllowed)
    assert opened == []


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_it_connects_to_the_address_it_checked_never_to_a_second_answer(fake_mail, mailbox, monkeypatch, security):
    # DNS rebinding: the name answers once with an address that passes, then with nothing at all. Each connection goes
    # to the address that was checked; it never asks the name again.
    asked = resolving(monkeypatch, ["127.0.0.1"], ["127.0.0.1"], ["127.0.0.1"])
    incoming, outgoing = (replace(endpoint, host="localhost") for endpoint in endpoints(fake_mail, security))
    mailserver.probe(incoming, outgoing, PASSWORD)
    mailserver.smtp_backend(outgoing, PASSWORD).send_messages([EmailMessage("Hola", "Texto", ADDRESS, [ADDRESS])])
    assert asked == ["localhost"] * 3
    assert "LOGIN" in [command.name for command in fake_mail.commands]
    assert len(fake_mail.received) == 1


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_a_public_server_is_reached_at_its_address_and_its_certificate_checked_by_its_name(
    fake_mail, mailbox, settings, monkeypatch, security
):
    # The name resolves to a public address; the connection to it is taken to the fake server. The certificate names
    # «localhost» and 127.0.0.1, never that address: it only passes when TLS checks it by the name.
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    resolving(monkeypatch, [PUBLIC], [PUBLIC], [PUBLIC])
    real, reached = socket.create_connection, []

    def create_connection(address, *args, **kwargs):
        reached.append(address)
        return real(("127.0.0.1", address[1]) if address[0] == PUBLIC else address, *args, **kwargs)

    monkeypatch.setattr(socket, "create_connection", create_connection)
    incoming, outgoing = (replace(endpoint, host="localhost") for endpoint in endpoints(fake_mail, security))
    mailserver.probe(incoming, outgoing, PASSWORD)
    mailserver.smtp_backend(outgoing, PASSWORD).send_messages([EmailMessage("Hola", "Texto", ADDRESS, [ADDRESS])])
    assert reached == [(PUBLIC, incoming.port), (PUBLIC, outgoing.port), (PUBLIC, outgoing.port)]
    assert len(fake_mail.received) == 1
