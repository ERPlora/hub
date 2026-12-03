"""Walking a mailbox's folders over IMAP (``folders``): the inbox and the sent folder by its special use, never the junk
one; each opened read-only; the UIDs after the last one read, those of the last days and those still there; the emails
fetched in batches without marking them read. Against the fake servers of ``fake_mail``."""

import datetime as dt

import pytest

from apps.email_inbox import folders, mailserver
from apps.email_inbox.mailserver import Endpoint
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"


def ago(**delta) -> dt.datetime:
    return dt.datetime.now(dt.UTC).replace(microsecond=0) - dt.timedelta(**delta)


def raw(number: int) -> bytes:
    return (
        f"From: ana@cliente.example\r\nTo: {ADDRESS}\r\nSubject: Hola {number}\r\n"
        f"Message-ID: <m{number}@cliente.example>\r\n\r\nTexto {number}\r\n"
    ).encode()


@pytest.fixture
def mailbox(fake_mail):
    return fake_mail.add_user(ADDRESS, PASSWORD)


@pytest.fixture
def client(fake_mail, mailbox):
    fields = fake_mail.account_fields(ADDRESS)
    endpoint = Endpoint(fields["imap_host"], fields["imap_port"], "ssl", ADDRESS)
    with mailserver.imap(endpoint, PASSWORD) as session:
        yield session


def test_the_inbox_and_the_sent_folder_are_read_never_the_junk_one(client):
    assert folders.to_read(client) == [("inbox", "INBOX"), ("sent", "Sent")]


def test_a_mailbox_without_a_sent_folder_reads_its_inbox():
    class NoSent:
        def find_special_folder(self, flag):
            return None

    assert folders.to_read(NoSent()) == [("inbox", "INBOX")]


def test_a_folder_is_opened_read_only_with_its_uidvalidity_and_its_highest_uid(fake_mail, mailbox, client):
    for number in (1, 2, 3):
        mailbox.add("INBOX", raw(number))
    mailbox.remove("INBOX", 3)

    opened = folders.open_folder(client, "INBOX")

    assert (opened.name, opened.uidvalidity, opened.top_uid) == ("INBOX", mailbox.uidvalidity("INBOX"), 3)
    assert "SELECT" not in {command.name for command in fake_mail.commands}


def test_the_uids_after_the_last_one_read(mailbox, client):
    for number in (1, 2, 3):
        mailbox.add("INBOX", raw(number))
    folders.open_folder(client, "INBOX")

    assert folders.new_uids(client, 1) == [2, 3]
    assert folders.new_uids(client, 3) == []


def test_the_uids_of_the_last_days(mailbox, client):
    mailbox.add("INBOX", raw(1), internal_date=ago(days=40))
    mailbox.add("INBOX", raw(2), internal_date=ago(days=3))
    folders.open_folder(client, "INBOX")

    assert folders.uids_since(client, ago(days=30).date()) == [2]


def test_which_of_the_uids_kept_are_still_there(mailbox, client):
    for number in (1, 2, 3, 4):
        mailbox.add("INBOX", raw(number))
    mailbox.remove("INBOX", 2)
    folders.open_folder(client, "INBOX")

    assert folders.still_there(client, {1, 2, 3}) == {1, 3}
    assert folders.still_there(client, set()) == set()


def test_the_emails_come_in_batches_with_their_date_and_none_is_marked_read(fake_mail, mailbox, client):
    when = ago(hours=2)
    for number in (1, 2, 3):
        mailbox.add("INBOX", raw(number), internal_date=when)
    folders.open_folder(client, "INBOX")

    batches = list(folders.fetched(client, [1, 2, 3], batch=2))

    assert [[uid for uid, _raw, _at in batch] for batch in batches] == [[1, 2], [3]]
    uid, content, received = batches[0][0]
    assert content == raw(1)
    assert received == when
    assert fake_mail.changes() == []
    assert all(not message.flags for message in mailbox.messages("INBOX"))


def test_one_email_is_fetched_whole_and_one_no_longer_there_is_none(mailbox, client):
    mailbox.add("INBOX", raw(1))
    folders.open_folder(client, "INBOX")

    assert folders.fetch_whole(client, 1) == raw(1)
    assert folders.fetch_whole(client, 9) is None
