"""The fake mail servers the inbox's tests talk to: the trust in the session's certificate, the SMTP server driven with
``smtplib`` (what the Hub sends with), the fields of an account on them and the servers run on their own for the browser
tests."""

import errno
import json
import os
import smtplib
import socket
import ssl
import subprocess
import sys
import time
from email.message import EmailMessage
from pathlib import Path

import httpx
import pytest
from imapclient import IMAPClient

from apps.email_inbox.tests.fake_imap import HOST, MailStore
from apps.email_inbox.tests.fake_mail import FakeSmtp, _SmtpHandler, fake_mail, fake_mail_certificate
from apps.email_inbox.tests.test_fake_imap import ADDRESS, PASSWORD, connect, email_bytes

#: The fixtures this module takes from the fake servers (``mailbox`` is the app's conftest's).
__all__ = ["fake_mail", "fake_mail_certificate"]


def test_the_default_context_refuses_the_certificate_without_the_session_trust(fake_mail, mailbox, monkeypatch):
    monkeypatch.delenv("SSL_CERT_FILE")
    with pytest.raises(ssl.SSLCertVerificationError):
        IMAPClient(fake_mail.imap.host, fake_mail.imap.port, ssl_context=ssl.create_default_context(), timeout=5)



# SMTP


def outgoing(to: str = "ana@cliente.example") -> EmailMessage:
    message = EmailMessage()
    message["From"] = ADDRESS
    message["To"] = to
    message["Subject"] = "Re: Cita"
    message.set_content("El jueves a las 10.")
    return message


def test_smtp_over_ssl_takes_the_mail_after_the_login(fake_mail, mailbox):
    with smtplib.SMTP_SSL(fake_mail.smtp.host, fake_mail.smtp.port, context=ssl.create_default_context()) as smtp:
        smtp.login(ADDRESS, PASSWORD)
        smtp.send_message(outgoing())
    [received] = fake_mail.received
    assert (received.login, received.mail_from, received.recipients) == (ADDRESS, ADDRESS, ["ana@cliente.example"])
    assert received.message["Subject"] == "Re: Cita"


def test_smtp_with_starttls(fake_mail, mailbox):
    with smtplib.SMTP(fake_mail.smtp_starttls.host, fake_mail.smtp_starttls.port, timeout=5) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(ADDRESS, PASSWORD)
        smtp.send_message(outgoing())
    assert len(fake_mail.received) == 1


def test_smtp_refuses_a_wrong_password_and_a_refused_login(fake_mail, mailbox):
    with smtplib.SMTP_SSL(fake_mail.smtp.host, fake_mail.smtp.port, context=ssl.create_default_context()) as smtp:
        with pytest.raises(smtplib.SMTPAuthenticationError) as wrong:
            smtp.login(ADDRESS, "old-password")
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")
    with smtplib.SMTP_SSL(fake_mail.smtp.host, fake_mail.smtp.port, context=ssl.create_default_context()) as smtp:
        with pytest.raises(smtplib.SMTPAuthenticationError) as refused:
            smtp.login(ADDRESS, PASSWORD)
    assert (wrong.value.smtp_code, refused.value.smtp_code) == (535, 535)
    assert b"Username and Password not accepted" in refused.value.smtp_error


def test_smtp_takes_no_mail_without_a_login(fake_mail, mailbox):
    with smtplib.SMTP_SSL(fake_mail.smtp.host, fake_mail.smtp.port, context=ssl.create_default_context()) as smtp:
        with pytest.raises(smtplib.SMTPSenderRefused) as refused:
            smtp.send_message(outgoing())
    assert refused.value.smtp_code == 530


def test_smtp_rejects_a_recipient_with_a_permanent_error(fake_mail, mailbox):
    fake_mail.reject_recipient("nadie@cliente.example", "550 5.1.1 The email account does not exist")
    with smtplib.SMTP_SSL(fake_mail.smtp.host, fake_mail.smtp.port, context=ssl.create_default_context()) as smtp:
        smtp.login(ADDRESS, PASSWORD)
        with pytest.raises(smtplib.SMTPRecipientsRefused) as refused:
            smtp.send_message(outgoing("nadie@cliente.example"))
    assert refused.value.recipients["nadie@cliente.example"][0] == 550
    assert fake_mail.received == []


@pytest.mark.parametrize("security", ["ssl", "starttls"])
def test_an_smtp_server_holds_its_port_from_the_moment_it_is_made(fake_mail_certificate, security):
    """Between being made and being started, no other process can take the port the server says it has."""
    smtp = FakeSmtp(_SmtpHandler(MailStore()), fake_mail_certificate.server_context(), security)
    try:
        with socket.socket() as other, pytest.raises(OSError) as taken:
            other.bind((HOST, smtp.port))
        assert taken.value.errno == errno.EADDRINUSE
    finally:
        smtp.start()
        smtp.stop()


def test_the_account_fields_point_at_the_servers_of_each_security(fake_mail):
    assert fake_mail.account_fields(ADDRESS) == {
        "imap_host": fake_mail.imap.host,
        "imap_port": fake_mail.imap.port,
        "imap_security": "ssl",
        "imap_username": ADDRESS,
        "smtp_host": fake_mail.smtp.host,
        "smtp_port": fake_mail.smtp.port,
        "smtp_security": "ssl",
        "smtp_username": ADDRESS,
    }
    starttls = fake_mail.account_fields(ADDRESS, security="starttls")
    assert (starttls["imap_port"], starttls["smtp_port"]) == (fake_mail.imap_starttls.port, fake_mail.smtp_starttls.port)


# On its own, for the browser tests


def wait_for(check, seconds: float = 15):
    deadline = time.monotonic() + seconds
    while time.monotonic() < deadline:
        found = check()
        if found:
            return found
        time.sleep(0.1)
    raise AssertionError("timed out")


def test_on_its_own_it_serves_seeds_from_a_folder_and_writes_down_what_it_takes(tmp_path, monkeypatch):
    command = [sys.executable, "-m", "apps.email_inbox.tests.fake_mail", "--imap-port", "0", "--smtp-port", "0"]
    command += ["--user", f"{ADDRESS}:{PASSWORD}", "--state-dir", str(tmp_path)]
    process = subprocess.Popen(command, cwd=Path(__file__).resolve().parents[3], env=dict(os.environ))
    try:
        ready = wait_for(lambda: (tmp_path / "ready").exists() and json.loads((tmp_path / "ready").read_text()))
        imap_port, smtp_port = ready["imap"], ready["smtp"]
        monkeypatch.setenv("SSL_CERT_FILE", str(tmp_path / "ca-bundle.pem"))
        seed = tmp_path / "seed" / ADDRESS / "INBOX"
        seed.mkdir(parents=True, exist_ok=True)
        (seed / "first.part").write_bytes(email_bytes())
        (seed / "first.part").rename(seed / "first.eml")
        server = type("Server", (), {"host": "127.0.0.1", "port": imap_port, "security": "ssl"})

        def seeded():
            with connect(server) as client:
                client.select_folder("INBOX", readonly=True)
                return client.search("ALL")

        assert wait_for(seeded) == [1]
        with smtplib.SMTP_SSL("127.0.0.1", smtp_port, context=ssl.create_default_context()) as smtp:
            smtp.login(ADDRESS, PASSWORD)
            smtp.send_message(outgoing())
        [written] = wait_for(lambda: sorted((tmp_path / "received").glob("*.eml")))
        assert b"Subject: Re: Cita" in written.read_bytes()
    finally:
        process.terminate()
        process.wait(timeout=10)


@pytest.mark.parametrize("option", ["--imap-port", "--smtp-port"])
def test_on_its_own_it_listens_on_the_port_it_is_given(tmp_path, option):
    """The night's stack tells the Hub and the specs which ports to use. Shown with that port already taken, held for
    the whole test so no other process can take it in between: a server listening elsewhere would say it is ready."""
    with socket.create_server((HOST, 0)) as taken:
        ports = {"--imap-port": "0", "--smtp-port": "0", option: str(taken.getsockname()[1])}
        command = [sys.executable, "-m", "apps.email_inbox.tests.fake_mail", "--state-dir", str(tmp_path)]
        for name, port in ports.items():
            command += [name, port]
        cwd = Path(__file__).resolve().parents[3]
        process = subprocess.Popen(command, cwd=cwd, env=dict(os.environ), stderr=subprocess.PIPE, text=True)
        try:
            wait_for(lambda: process.poll() is not None or (tmp_path / "ready").exists())
        finally:
            process.terminate()
            _, errors = process.communicate(timeout=10)
    assert not (tmp_path / "ready").exists()
    assert "Address already in use" in errors


def test_on_its_own_it_also_serves_the_fake_microsoft_with_the_same_certificate(tmp_path):
    command = [sys.executable, "-m", "apps.email_inbox.tests.fake_mail", "--imap-port", "0", "--smtp-port", "0"]
    command += ["--microsoft-port", "0", "--state-dir", str(tmp_path)]
    process = subprocess.Popen(command, cwd=Path(__file__).resolve().parents[3], env=dict(os.environ))
    try:
        ready = wait_for(lambda: (tmp_path / "ready").exists() and json.loads((tmp_path / "ready").read_text()))
        context = ssl.create_default_context(cafile=str(tmp_path / "ca-bundle.pem"))
        with httpx.Client(verify=context) as client:
            sent = client.get(f"https://127.0.0.1:{ready['microsoft']}/_fake/sent")
    finally:
        process.terminate()
        process.wait(timeout=10)
    assert (sent.status_code, sent.json()) == (200, [])
