"""Reading one account's mailbox after the task's COMMIT (``services.reading``; EMAIL_INBOX-F05, F14, F03): the first
reading brings the last 30 days, closed; the next ones what came since the last UID read; a changed UIDVALIDITY reads the
last 30 days again without repeating anything; what left the mailbox leaves the inbox; a refused password or a server
that does not answer sets the account's state. The mailbox never changes. Against the fake servers of ``fake_mail``."""

import datetime as dt
import socket

import pytest
from django.utils import timezone

from apps.email_inbox import credentials
from apps.email_inbox import events as names
from apps.email_inbox.models import Account, Conversation, Folder, Message
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import HUB_DB, events, make_account, system

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"


def an_email(number: int, *, sender: str = "ana@cliente.example", to: str = ADDRESS, extra: str = "") -> bytes:
    return (
        f"From: Ana <{sender}>\r\nTo: {to}\r\nSubject: Hola {number}\r\nMessage-ID: <m{number}@cliente.example>\r\n"
        f"Date: Wed, 14 Oct 2026 09:{number:02d}:00 +0000\r\n{extra}\r\nTexto {number}\r\n"
    ).encode()


def days_ago(days: float) -> dt.datetime:
    return timezone.now().replace(microsecond=0) - dt.timedelta(days=days)


@pytest.fixture
def account(fake_mail, mailbox):
    return make_account(
        ADDRESS,
        **fake_mail.account_fields(ADDRESS),
        password_token=credentials.seal(PASSWORD),
        status=Account.Status.IMPORTING,
        sync_due_at=timezone.now(),
        sync_claimed_until=timezone.now() + dt.timedelta(minutes=10),
    )


def read_again(account: Account) -> Account:
    read(A, account.id)
    account.refresh_from_db()
    return account


# ── The first reading ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_first_reading_brings_the_last_30_days_closed_and_leaves_the_mailbox_as_it_was(fake_mail, mailbox, account):
    mailbox.add("INBOX", an_email(1), internal_date=days_ago(45))
    mailbox.add("INBOX", an_email(2), internal_date=days_ago(3))
    mailbox.add("Sent", an_email(3, sender=ADDRESS, to="luis@cliente.example"), internal_date=days_ago(2))
    mailbox.add("Junk", an_email(4), internal_date=days_ago(1))

    account = read_again(account)

    assert sorted(Message.objects.values_list("message_id", "folder", "direction")) == [
        ("m2@cliente.example", "inbox", "inbound"),
        ("m3@cliente.example", "sent", "outbound"),
    ]
    assert set(Conversation.objects.values_list("status", "unread_count")) == {("closed", 0)}
    assert events(names.MESSAGE_RECEIVED) == []
    assert set(Folder.objects.values_list("role", "name", "uidvalidity", "last_uid")) == {
        ("inbox", "INBOX", mailbox.uidvalidity("INBOX"), 2),
        ("sent", "Sent", mailbox.uidvalidity("Sent"), 1),
    }
    assert (account.status, account.sync_claimed_until) == ("connected", None)
    assert account.sync_due_at > timezone.now() + dt.timedelta(minutes=4)
    assert events(names.ACCOUNT_SYNCED) == [{"id": str(account.id)}]
    assert fake_mail.changes() == []
    assert {command.name for command in fake_mail.commands} & {"SELECT", "STORE", "UID STORE", "APPEND"} == set()
    assert all(not message.flags for message in mailbox.messages("INBOX"))


def test_an_empty_mailbox_is_read_and_left_where_it_is(mailbox, account):
    account = read_again(account)

    assert account.status == "connected"
    assert set(Folder.objects.values_list("role", "last_uid")) == {("inbox", 0), ("sent", 0)}


# ── The next readings ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_next_reading_brings_what_came_since_as_new(mailbox, account):
    mailbox.add("INBOX", an_email(1), internal_date=days_ago(1))
    read_again(account)
    mailbox.add("INBOX", an_email(2, extra="In-Reply-To: <m1@cliente.example>\r\n"))
    mailbox.add("Sent", an_email(3, sender=ADDRESS, to="ana@cliente.example", extra="In-Reply-To: <m2@cliente.example>\r\n"))

    read_again(account)

    conversation = Conversation.objects.get()
    assert conversation.messages.count() == 3
    assert (conversation.status, conversation.unread_count, conversation.last_message_direction) == (
        "open",
        1,
        "outbound",
    )
    assert len(events(names.MESSAGE_RECEIVED)) == 2
    assert Folder.objects.get(role="inbox").last_uid == 2


def test_an_email_deleted_in_the_mailbox_leaves_the_inbox_at_the_next_reading(mailbox, account):
    mailbox.add("INBOX", an_email(1), internal_date=days_ago(1))
    mailbox.add("INBOX", an_email(2), internal_date=days_ago(1))
    read_again(account)
    mailbox.remove("INBOX", 1)

    read_again(account)

    assert list(Message.objects.values_list("message_id", flat=True)) == ["m2@cliente.example"]


def test_a_new_uidvalidity_reads_the_last_30_days_again_without_repeating_anything(mailbox, account):
    mailbox.add("INBOX", an_email(1), internal_date=days_ago(1))
    read_again(account)
    raw = mailbox.messages("INBOX")[0].raw
    mailbox.remove("INBOX", 1)
    mailbox.set_uidvalidity("INBOX", 4242)
    mailbox.add("INBOX", raw, internal_date=days_ago(1))
    mailbox.add("INBOX", an_email(2), internal_date=days_ago(1))

    read_again(account)

    assert sorted(Message.objects.values_list("message_id", "uidvalidity", "uid")) == [
        ("m1@cliente.example", 4242, 2),
        ("m2@cliente.example", 4242, 3),
    ]
    assert Folder.objects.get(role="inbox").uidvalidity == 4242
    assert len(events(names.MESSAGE_RECEIVED)) == 1


def test_an_email_nobody_can_read_whole_is_kept_with_what_could_be_read(mailbox, account):
    mailbox.add("INBOX", b"\x00\xff garbage without headers", internal_date=days_ago(1))
    read_again(account)
    mailbox.add("INBOX", b'Subject: Cut\r\nContent-Type: multipart/mixed; boundary="B"\r\n\r\n--B\r\n\r\nstart')

    read_again(account)

    assert Message.objects.count() == 2
    assert Message.objects.get(subject="Cut").incomplete is True


# ── When the server fails ─────────────────────────────────────────────────────────────────────────────────────────


def test_a_refused_password_waits_for_its_correction(fake_mail, account):
    fake_mail.refuse_imap_login("[AUTHENTICATIONFAILED] Invalid credentials (Failure)")

    account = read_again(account)

    assert (account.status, account.status_message, account.sync_due_at) == (
        "password_rejected",
        "Invalid credentials (Failure)",
        None,
    )


def closed_port() -> int:
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def test_a_server_that_does_not_answer_is_tried_again_and_its_silence_is_noted(account):
    Account.objects.filter(pk=account.pk).update(imap_port=closed_port())

    account = read_again(account)

    assert account.status == "unreachable"
    assert account.unreachable_since is not None
    assert account.sync_due_at > timezone.now()
    assert account.sync_claimed_until is None


def test_a_server_inside_is_noted_as_not_answering_with_why_and_never_connected_to(fake_mail, account, settings):
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []

    account = read_again(account)

    assert (account.status, account.status_message) == (
        "unreachable",
        "That server cannot be used: it is not a public internet address.",
    )
    assert fake_mail.commands == []


def test_an_account_disconnected_before_its_reading_is_not_read(fake_mail, account):
    Account.objects.filter(pk=account.pk).delete()

    read(A, account.id)

    assert not [command for command in fake_mail.commands if command.name == "LOGIN"]


def test_the_workers_task_reads_each_account_due_after_its_commit(mailbox, account, django_capture_on_commit_callbacks):
    mailbox.add("INBOX", an_email(1), internal_date=days_ago(1))
    Account.objects.filter(pk=account.pk).update(sync_claimed_until=None)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        assert system("email_inbox.account.sync").accounts == 1

    account.refresh_from_db()
    assert account.status == "connected"
    assert Message.objects.count() == 1
