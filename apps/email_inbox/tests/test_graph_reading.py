"""Reading a Microsoft mailbox through Graph (``services.graph_reading``, from ``services.reading``; EMAIL_INBOX-F05,
F23, F03): the first reading brings the last 30 days of the inbox and of Sent Items, closed and telling nobody; the next
ones what came and what left since the link the last one ended with; a link Microsoft forgot reads the last 30 days
again without repeating anything; an email sent from the Hub is matched when it comes back from Sent Items. A grant no
longer valid waits to be signed in again, Microsoft's refusal is said with its words, and the mailbox never changes.
Against the fake Microsoft of ``fake_microsoft``."""

import datetime as dt
import logging

import httpx
import pytest
from django.utils import timezone

from apps.email_inbox import credentials, graph
from apps.email_inbox import events as names
from apps.email_inbox.models import Account, Conversation, Folder, Message
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_microsoft import fake_microsoft, graph_error, token_error
from base.tenancy.tests.business import A

from .conftest import HUB_DB, events, make_conversation, make_message, make_microsoft_account

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"


def an_email(number: int, *, sender: str = "ana@cliente.example", to: str = ADDRESS, extra: str = "") -> bytes:
    return (
        f"From: Ana <{sender}>\r\nTo: {to}\r\nSubject: Hola {number}\r\nMessage-ID: <m{number}@cliente.example>\r\n"
        f"Date: Wed, 14 Oct 2026 09:{number:02d}:00 +0000\r\n{extra}\r\nTexto {number}\r\n"
    ).encode()


def days_ago(days: float) -> dt.datetime:
    return timezone.now().replace(microsecond=0) - dt.timedelta(days=days)


@pytest.fixture
def box(fake_microsoft):
    return fake_microsoft.mailbox(ADDRESS)


@pytest.fixture
def account(fake_microsoft, box):
    return make_microsoft_account(
        fake_microsoft.grant(ADDRESS),
        status=Account.Status.IMPORTING,
        sync_due_at=timezone.now(),
        sync_claimed_until=timezone.now() + dt.timedelta(minutes=10),
    )


def read_again(account: Account) -> Account:
    read(A, account.id)
    account.refresh_from_db()
    return account


def fetched(fake_microsoft) -> list[str]:
    return [request.url.path for request in fake_microsoft.graph_requests() if request.url.path.endswith("/$value")]


# ── The first reading ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_first_reading_brings_the_last_30_days_closed_and_leaves_the_mailbox_as_it_was(fake_microsoft, box, account):
    box.add("inbox", an_email(1), days_ago(45))
    inbox = box.add("inbox", an_email(2), days_ago(3))
    sent = box.add("sentitems", an_email(3, sender=ADDRESS, to="luis@cliente.example"), days_ago(2))

    account = read_again(account)

    assert sorted(Message.objects.values_list("message_id", "folder", "direction", "remote_id")) == [
        ("m2@cliente.example", "inbox", "inbound", inbox),
        ("m3@cliente.example", "sent", "outbound", sent),
    ]
    assert set(Conversation.objects.values_list("status", "unread_count")) == {("closed", 0)}
    assert events(names.MESSAGE_RECEIVED) == []
    assert {(role, name) for role, name, link in Folder.objects.values_list("role", "name", "delta_link") if link} == {
        ("inbox", "inbox"),
        ("sent", "sentitems"),
    }
    assert (account.status, account.status_message, account.sync_claimed_until) == ("connected", "", None)
    assert account.sync_due_at > timezone.now() + dt.timedelta(minutes=4)
    assert events(names.ACCOUNT_SYNCED) == [{"id": str(account.id)}]
    assert {request.method for request in fake_microsoft.graph_requests()} == {"GET"}
    assert len(box.messages("inbox")) == 2


def test_an_empty_mailbox_is_read_and_left_where_it_is(account):
    account = read_again(account)

    assert account.status == "connected"
    assert Folder.objects.exclude(delta_link="").count() == 2


# ── The next readings ─────────────────────────────────────────────────────────────────────────────────────────────


def test_the_next_reading_brings_what_came_since_as_new_and_fetches_nothing_twice(fake_microsoft, box, account):
    box.add("inbox", an_email(1), days_ago(1))
    read_again(account)
    box.add("inbox", an_email(2, extra="In-Reply-To: <m1@cliente.example>\r\n"))
    box.add("sentitems", an_email(3, sender=ADDRESS, extra="In-Reply-To: <m2@cliente.example>\r\n"))

    read_again(account)

    conversation = Conversation.objects.get()
    assert conversation.messages.count() == 3
    assert (conversation.status, conversation.unread_count, conversation.last_message_direction) == (
        "open",
        1,
        "outbound",
    )
    assert len(events(names.MESSAGE_RECEIVED)) == 2
    assert len(fetched(fake_microsoft)) == 3


def test_an_email_changed_in_the_mailbox_is_not_fetched_again(fake_microsoft, box, account):
    item = box.add("inbox", an_email(1), days_ago(1))
    read_again(account)
    raw = box.folders["inbox"][item].raw
    box.folders["inbox"][item].change = fake_microsoft.next_change()  # read, flagged: it comes again in the changes
    box.folders["inbox"][item].raw = raw

    read_again(account)

    assert Message.objects.count() == 1
    assert len(fetched(fake_microsoft)) == 1


def test_an_email_deleted_in_the_mailbox_leaves_the_inbox_at_the_next_reading(box, account):
    first = box.add("inbox", an_email(1), days_ago(1))
    box.add("inbox", an_email(2), days_ago(1))
    read_again(account)
    box.remove("inbox", first)

    read_again(account)

    assert list(Message.objects.values_list("message_id", flat=True)) == ["m2@cliente.example"]


def test_an_email_sent_from_the_hub_is_matched_when_it_comes_back_from_sent_items(box, account):
    read_again(account)
    conversation = make_conversation(account, "luis@cliente.example")
    hub = make_message(
        conversation, "m5@cliente.example", direction="outbound", origin="hub", status="sent", send_key=None
    )
    item = box.add("sentitems", an_email(5, sender=ADDRESS, to="luis@cliente.example"))

    read_again(account)

    hub.refresh_from_db()
    assert Message.objects.count() == 1
    assert (hub.folder, hub.remote_id, hub.origin, hub.in_sent_folder) == ("sent", item, "hub", True)
    assert events(names.MESSAGE_RECEIVED) == []


def test_a_link_microsoft_forgot_reads_the_last_30_days_again_without_repeating_anything(fake_microsoft, box, account):
    first = box.add("inbox", an_email(1), days_ago(1))
    read_again(account)
    raw = box.folders["inbox"][first].raw
    fake_microsoft.forget_changes(ADDRESS, "inbox")
    box.remove("inbox", first)
    again = box.add("inbox", raw, days_ago(1))
    box.add("inbox", an_email(2), days_ago(1))

    read_again(account)

    assert sorted(Message.objects.values_list("message_id", "remote_id")) == [
        ("m1@cliente.example", again),
        ("m2@cliente.example", Message.objects.get(message_id="m2@cliente.example").remote_id),
    ]
    assert len(events(names.MESSAGE_RECEIVED)) == 1
    box.forgotten.clear()
    box.add("inbox", an_email(3))
    assert read_again(account).status == "connected"
    assert Message.objects.count() == 3


def test_a_shared_mailbox_is_read_through_its_own_path_as_whoever_signed_in(fake_microsoft, box):
    box.add("inbox", an_email(1), days_ago(1))
    account = make_microsoft_account(
        fake_microsoft.grant("ana@salon.example", access=(ADDRESS,)), signed_in_as="ana@salon.example"
    )

    read_again(account)

    assert Message.objects.count() == 1
    assert {request.url.path.split("/")[2:4] == ["users", ADDRESS] for request in fake_microsoft.graph_requests()} == {
        True
    }


def test_the_grant_microsoft_renews_while_reading_is_kept(fake_microsoft, box):
    fake_microsoft.expires_in = 60
    grant = fake_microsoft.grant(ADDRESS)
    account = make_microsoft_account(grant)

    account = read_again(account)

    assert credentials.unseal(account.grant_token) != grant
    assert account.status == "connected"


# ── When Microsoft fails ──────────────────────────────────────────────────────────────────────────────────────────


def test_a_grant_microsoft_no_longer_takes_waits_to_be_signed_in_again(fake_microsoft, account):
    fake_microsoft.expire_access_tokens()
    fake_microsoft.answer_token(
        token_error("invalid_grant", "AADSTS50173: The provided grant has expired.\r\nTrace ID: 1", suberror="bad_token")
    )

    account = read_again(account)

    assert (account.status, account.status_message, account.sync_due_at) == (
        "password_rejected",
        "AADSTS50173: The provided grant has expired.",
        None,
    )


def test_a_mailbox_microsoft_refuses_is_noted_with_its_words_and_tried_again(fake_microsoft, account):
    fake_microsoft.answer_graph("messages/delta", graph_error(403, "ErrorAccessDenied", "Access is denied."))

    account = read_again(account)

    assert (account.status, account.status_message) == ("unreachable", "Access is denied.")
    assert account.sync_due_at > timezone.now()


def test_microsoft_silent_is_tried_again_and_its_silence_noted(fake_microsoft, account):
    fake_microsoft.answer_graph("messages/delta", graph_error(503, "ServiceUnavailable", "Try later."))

    account = read_again(account)

    assert (account.status, account.status_message) == ("unreachable", "Try later.")
    assert account.unreachable_since is not None
    assert account.sync_claimed_until is None


@pytest.mark.parametrize("refusal", ["refused", "not set up"])
def test_erploras_own_application_refused_leaves_the_account_as_it_was_and_reads_it_later(
    fake_microsoft, account, settings, caplog, refusal
):
    fake_microsoft.expire_access_tokens()
    if refusal == "refused":
        fake_microsoft.answer_token(token_error("invalid_client", "AADSTS7000215: Invalid client secret provided."))
    else:
        settings.MICROSOFT_CLIENT_SECRET = ""

    with caplog.at_level(logging.ERROR):
        account = read_again(account)

    assert (account.status, account.status_message, account.unreachable_since, account.failed_at) == (
        "importing",
        "",
        None,
        None,
    )
    assert account.sync_claimed_until is None
    assert account.sync_due_at > timezone.now() + dt.timedelta(minutes=4)
    assert [record.levelno for record in caplog.records if record.name.startswith("apps.email_inbox")] == [logging.ERROR]


def test_an_answer_microsoft_sent_that_cannot_be_read_is_noted_and_the_account_let_go(fake_microsoft, account):
    fake_microsoft.answer_graph("messages/delta", httpx.Response(200, text="<html>maintenance</html>"))

    account = read_again(account)

    assert (account.status, account.status_message) == ("unreachable", "Microsoft's answer could not be read.")
    assert account.sync_claimed_until is None


def test_the_reading_waits_a_short_wait_microsoft_asks_for(fake_microsoft, box, account, monkeypatch):
    waited: list[float] = []
    monkeypatch.setattr(graph.time, "sleep", waited.append)
    box.add("inbox", an_email(1), days_ago(1))
    fake_microsoft.answer_graph("messages/delta", graph_error(429, "ApplicationThrottled", "Slow down.", {"Retry-After": "1"}))

    account = read_again(account)

    assert waited == [1]
    assert (account.status, Message.objects.count()) == ("connected", 1)
