"""The fake IMAP server the inbox's tests read from, driven with the client the Hub uses (``imapclient``) and the
default TLS context, which trusts the session's certificate only while a test asks for ``fake_mail``: logging in over
TLS or after STARTTLS, its folders, searching and fetching without marking anything read, the copy of what is sent, and
the log that proves nothing else changed the mailbox."""

import datetime as dt
import ssl
from email import message_from_bytes, policy
from email.message import EmailMessage

import pytest
from imapclient import IMAPClient
from imapclient.exceptions import IMAPClientError, LoginError
from imapclient.imapclient import SENT

from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
OCT_14 = dt.datetime(2026, 10, 14, 9, 30, tzinfo=dt.UTC)
OCT_15 = dt.datetime(2026, 10, 15, 10, 0, tzinfo=dt.UTC)
PDF = b"%PDF-1.4 fake invoice"


def email_bytes(subject: str = "Cita", message_id: str = "m1@cliente.example", attachment: bool = False) -> bytes:
    message = EmailMessage()
    message["From"] = "Ana <ana@cliente.example>"
    message["To"] = ADDRESS
    message["Subject"] = subject
    message["Message-ID"] = f"<{message_id}>"
    message.set_content("Quiero cita el jueves.")
    if attachment:
        message.add_attachment(PDF, maintype="application", subtype="pdf", filename="presupuesto.pdf")
    return message.as_bytes(policy=policy.SMTP)


def connect(server, user: str = ADDRESS, password: str = PASSWORD) -> IMAPClient:
    client = IMAPClient(
        server.host, server.port, ssl=server.security == "ssl", ssl_context=ssl.create_default_context(), timeout=5
    )
    # Aware internal dates: imapclient's own normalising moves them by today's daylight saving, not theirs.
    client.normalise_times = False
    if server.security == "starttls":
        client.starttls(ssl.create_default_context())
    client.login(user, password)
    return client


# IMAP: connecting


def test_a_client_that_trusts_the_session_certificate_logs_in_over_tls(fake_mail, mailbox):
    with connect(fake_mail.imap) as client:
        assert b"IMAP4REV1" in client.capabilities()


def test_a_wrong_password_is_refused_as_failed_authentication(fake_mail, mailbox):
    with pytest.raises(LoginError, match="AUTHENTICATIONFAILED"):
        connect(fake_mail.imap, password="old-password")


def test_a_changed_password_is_the_one_asked(fake_mail, mailbox):
    mailbox.password = "new-password"
    with pytest.raises(LoginError):
        connect(fake_mail.imap)
    with connect(fake_mail.imap, password="new-password") as client:
        assert client.noop()


def test_a_refused_login_answers_what_the_test_says(fake_mail, mailbox):
    fake_mail.refuse_imap_login("[UNAVAILABLE] Temporary authentication failure")
    with pytest.raises(LoginError, match="UNAVAILABLE"):
        connect(fake_mail.imap)
    fake_mail.refuse_imap_login(None)
    with connect(fake_mail.imap) as client:
        assert client.noop()


def test_starttls_comes_before_the_login(fake_mail, mailbox):
    plain = IMAPClient(fake_mail.imap_starttls.host, fake_mail.imap_starttls.port, ssl=False, timeout=5)
    assert b"STARTTLS" in plain.capabilities()
    with pytest.raises(LoginError, match="PRIVACYREQUIRED"):
        plain.login(ADDRESS, PASSWORD)
    plain.shutdown()
    with connect(fake_mail.imap_starttls) as client:
        assert client.noop()


# IMAP: reading


def test_the_folders_carry_their_special_use(fake_mail, mailbox):
    with connect(fake_mail.imap) as client:
        folders = {name: flags for flags, _delimiter, name in client.list_folders()}
        assert set(folders) == {"INBOX", "Sent", "Junk"}
        assert b"\\Sent" in folders["Sent"] and b"\\Junk" in folders["Junk"]
        assert client.find_special_folder(SENT) == "Sent"


def test_a_folder_of_its_own_name_and_use(fake_mail, mailbox):
    mailbox.add_folder("[Gmail]/Sent Mail", "\\Sent")
    with connect(fake_mail.imap) as client:
        assert client.find_special_folder(SENT) in {"Sent", "[Gmail]/Sent Mail"}
        assert client.list_folders(pattern="[Gmail]/*")[0][2] == "[Gmail]/Sent Mail"


def test_select_and_status_tell_uidvalidity_and_how_many(fake_mail, mailbox):
    mailbox.add("INBOX", email_bytes(), OCT_14)
    mailbox.add("INBOX", email_bytes(message_id="m2@cliente.example"), OCT_15)
    with connect(fake_mail.imap) as client:
        selected = client.select_folder("INBOX", readonly=True)
        status = client.folder_status("INBOX", [b"UIDVALIDITY", b"UIDNEXT", b"MESSAGES"])
    assert (selected[b"EXISTS"], selected[b"UIDVALIDITY"], selected[b"UIDNEXT"]) == (2, mailbox.uidvalidity("INBOX"), 3)
    assert (status[b"MESSAGES"], status[b"UIDNEXT"]) == (2, 3)


def test_uid_search_by_all_by_uid_range_and_since(fake_mail, mailbox):
    for number, when in enumerate((OCT_14, OCT_15, OCT_15), start=1):
        mailbox.add("INBOX", email_bytes(message_id=f"m{number}@cliente.example"), when)
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX", readonly=True)
        assert client.search("ALL") == [1, 2, 3]
        assert client.search(["UID", "2:*"]) == [2, 3]
        # As every real server does: «n:*» past the last UID still names the last message.
        assert client.search(["UID", "9:*"]) == [3]
        assert client.search(["SINCE", dt.date(2026, 10, 15)]) == [2, 3]
        assert client.search(["UID", "1:2", "SINCE", dt.date(2026, 10, 15)]) == [2]


def test_fetch_peeks_without_marking_anything_read(fake_mail, mailbox):
    raw = email_bytes()
    uid = mailbox.add("INBOX", raw, OCT_15)
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX")
        fetched = client.fetch([uid], ["BODY.PEEK[]", "RFC822.SIZE", "INTERNALDATE", "FLAGS"])[uid]
        again = client.fetch([uid], ["FLAGS"])[uid]
    assert (fetched[b"BODY[]"], fetched[b"RFC822.SIZE"], fetched[b"FLAGS"], again[b"FLAGS"]) == (raw, len(raw), (), ())
    assert fetched[b"INTERNALDATE"] == OCT_15
    assert fake_mail.changes() == []


def test_fetch_of_the_header_of_some_fields_and_of_one_part(fake_mail, mailbox):
    uid = mailbox.add("INBOX", email_bytes(subject="Presupuesto", attachment=True), OCT_15)
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX", readonly=True)
        fetched = client.fetch([uid], ["BODY.PEEK[HEADER]", "BODY.PEEK[HEADER.FIELDS (MESSAGE-ID)]", "BODY.PEEK[2]"])
    header = fetched[uid][b"BODY[HEADER]"]
    assert header.endswith(b"\r\n\r\n") and b"Subject: Presupuesto" in header and b"Quiero cita" not in header
    assert fetched[uid][b"BODY[HEADER.FIELDS (MESSAGE-ID)]"] == b"Message-ID: <m1@cliente.example>\r\n\r\n"
    part = message_from_bytes(b"Content-Transfer-Encoding: base64\r\n\r\n" + fetched[uid][b"BODY[2]"])
    assert part.get_payload(decode=True) == PDF


def test_a_fetch_without_peek_marks_read_and_counts_as_a_change(fake_mail, mailbox):
    uid = mailbox.add("INBOX", email_bytes(), OCT_15)
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX")
        client.fetch([uid], ["BODY[]"])
    assert mailbox.messages("INBOX")[0].flags == {"\\Seen"}
    assert [command.name for command in fake_mail.changes()] == ["UID FETCH"]


def test_commands_that_change_the_mailbox_are_refused_and_logged(fake_mail, mailbox):
    uid = mailbox.add("INBOX", email_bytes(), OCT_15)
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX")
        for change in (
            lambda: client.add_flags([uid], [b"\\Seen"]),
            lambda: client.copy([uid], "Sent"),
            lambda: client.expunge(),
        ):
            with pytest.raises(IMAPClientError):
                change()
    assert [command.name for command in fake_mail.changes()] == ["UID STORE", "UID COPY", "EXPUNGE"]
    assert mailbox.messages("INBOX")[0].flags == set()


# IMAP: writing the copy of what was sent, and the test's own changes


def test_append_keeps_the_message_with_its_date_and_flags(fake_mail, mailbox):
    raw = email_bytes(subject="Re: Cita")
    with connect(fake_mail.imap) as client:
        answer = client.append("Sent", raw, flags=[b"\\Seen"], msg_time=OCT_15)
    stored = mailbox.messages("Sent")
    assert b"APPENDUID" in answer
    assert [(m.uid, m.raw, m.internal_date, m.flags) for m in stored] == [(1, raw, OCT_15, {"\\Seen"})]
    assert fake_mail.changes() == []


def test_a_removed_message_and_a_new_uidvalidity_show_at_the_next_select(fake_mail, mailbox):
    first = mailbox.add("INBOX", email_bytes(), OCT_14)
    mailbox.add("INBOX", email_bytes(message_id="m2@cliente.example"), OCT_15)
    mailbox.remove("INBOX", first)
    mailbox.set_uidvalidity("INBOX", 777)
    with connect(fake_mail.imap) as client:
        selected = client.select_folder("INBOX", readonly=True)
        assert (selected[b"EXISTS"], selected[b"UIDVALIDITY"]) == (1, 777)
        assert client.search("ALL") == [2]


def test_a_login_says_the_capabilities_of_the_signed_in_session_as_real_servers_do(fake_mail, mailbox):
    # Dovecot and Gmail answer LOGIN with [CAPABILITY …]: a client that refreshes them after signing in (Python's
    # imaplib from 3.14.6 on) reads them there and asks no CAPABILITY again, whatever its version.
    client = IMAPClient(fake_mail.imap.host, fake_mail.imap.port, ssl=True, ssl_context=ssl.create_default_context())
    with client:
        said = client.login(ADDRESS, PASSWORD)
    assert said.startswith(b"[CAPABILITY IMAP4rev1 ")
    assert b"LOGINDISABLED" not in said


def test_the_log_names_each_command_and_never_the_password(fake_mail, mailbox):
    with connect(fake_mail.imap) as client:
        client.select_folder("INBOX", readonly=True)
    names = [command.name for command in fake_mail.commands]
    assert names[-3:] == ["LOGIN", "EXAMINE", "LOGOUT"]
    assert all(PASSWORD not in command.arguments for command in fake_mail.commands)
    assert fake_mail.commands[-2].user == ADDRESS
