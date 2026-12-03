"""How the Hub talks to an account's own servers: where each one is, the password it opens, an IMAP session that logs
in and out, Django's SMTP backend for the account, the try of both before connecting, and the three ways a server can
fail, each with what the server said. Always against the fake servers of ``fake_mail``, over TLS the Hub verifies."""

import datetime as dt
import socket

import pytest
from django.core.mail import EmailMessage

from apps.email_inbox import credentials, mailserver
from apps.email_inbox.mailserver import Endpoint, PasswordRejected, Refused, Unreachable
from apps.email_inbox.models import Account
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
OCT_15 = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)


@pytest.fixture
def mailbox(fake_mail):
    return fake_mail.add_user(ADDRESS, PASSWORD)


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


def test_a_server_that_never_answers_is_unreachable_once_the_wait_is_over():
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

