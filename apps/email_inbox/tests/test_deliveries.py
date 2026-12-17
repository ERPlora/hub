"""What leaves after the COMMIT (EMAIL_INBOX-F12, F13), against the fake mail servers: the email by the account's own
SMTP server and its copy in the mailbox's sent folder; a refusal said as the server said it, a server that does not
answer tried again with the same key, a password the server no longer accepts, and the worker's task that hands over
again what was left half-way."""

import datetime as dt
import uuid

import pytest
from django.utils import timezone
from imapclient import SEEN

from apps.email_inbox import credentials
from apps.email_inbox.models import Account, Message
from apps.email_inbox.services import deliveries
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from apps.email_inbox.tests.mailbox_samples import luis, reply, thread
from base.tenancy.context import current_alias

from .conftest import HUB_DB, A, as_person, events, make_account, run, system

__all__ = ["fake_mail", "fake_mail_certificate", "luis", "reply", "thread"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"


@pytest.fixture
def citas(fake_mail, mailbox, luis):
    return make_account(
        ADDRESS, people=(luis.person,), password_token=credentials.seal(PASSWORD), **fake_mail.account_fields(ADDRESS)
    )


def later(monkeypatch, minutes: float) -> dt.datetime:
    moment = timezone.now() + dt.timedelta(minutes=minutes)
    monkeypatch.setattr(timezone, "now", lambda: moment)
    return moment


def resume(django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        return system("email_inbox.delivery.resume")


def pending():
    return system("email_inbox.delivery.next_resume").at


def test_a_reply_leaves_by_the_accounts_server_and_stays_in_its_sent_folder(fake_mail, mailbox, reply, thread):
    message = reply()

    [taken] = fake_mail.received
    assert taken.login == ADDRESS
    sent = taken.message
    assert sent["Message-ID"] == f"<{message.message_id}>"
    assert sent["From"].addresses[0].display_name == "Luis Gil"
    assert sent["In-Reply-To"] == "<m1@cliente.example>"
    assert "> ¿Tenéis hueco el jueves?" in sent.get_body(("plain",)).get_content()
    [copy] = mailbox.messages("Sent")
    assert f"<{message.message_id}>".encode() in copy.raw
    assert copy.flags == {SEEN.decode()}
    message.refresh_from_db()
    assert (message.status, message.in_sent_folder, message.next_attempt_at, message.claimed_until) == (
        "sent", True, None, None
    )
    assert events("email_inbox.message.delivered") == [
        {"id": str(message.id), "conversation_id": str(thread.id), "account_id": str(thread.account_id)}
    ]
    assert fake_mail.changes() == []


def test_gmail_keeps_its_own_copy(fake_mail, mailbox, citas, reply):
    Account.objects.filter(pk=citas.pk).update(is_gmail=True)

    message = reply()

    assert mailbox.messages("Sent") == []
    message.refresh_from_db()
    assert (message.status, message.in_sent_folder, message.next_attempt_at) == ("sent", False, None)


def test_what_the_server_refuses_is_said_as_it_said_it_and_sent_again_on_request(
    fake_mail, mailbox, reply, luis, django_capture_on_commit_callbacks
):
    fake_mail.reject_recipient("ana@cliente.example", "552 5.3.4 Message size exceeds fixed limit")

    message = reply()

    message.refresh_from_db()
    assert (message.status, message.error_code) == ("failed", "email_inbox.refused")
    assert "Message size exceeds fixed limit" in message.error_message
    assert (message.next_attempt_at, mailbox.messages("Sent")) == (None, [])
    assert events("email_inbox.message.failed") == [
        {"id": str(message.id), "conversation_id": str(message.conversation_id), "account_id": str(message.account_id)}
    ]

    fake_mail._smtp.rejected.clear()
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("email_inbox.message.retry", {"id": str(message.id)}, as_person(luis))

    message.refresh_from_db()
    assert (message.status, message.error_code, message.error_message) == ("sent", "", "")
    assert [taken.message["Message-ID"] for taken in fake_mail.received] == [f"<{message.message_id}>"]


def test_a_server_that_does_not_answer_is_tried_again_with_the_same_key(
    fake_mail, citas, reply, monkeypatch, django_capture_on_commit_callbacks
):
    Account.objects.filter(pk=citas.pk).update(smtp_port=1)

    message = reply()

    message.refresh_from_db()
    assert (message.status, message.attempts, message.claimed_until) == ("sending", 1, None)
    assert message.next_attempt_at > timezone.now() + dt.timedelta(minutes=4)
    assert pending() == message.next_attempt_at
    assert resume(django_capture_on_commit_callbacks).emails == 0

    Account.objects.filter(pk=citas.pk).update(smtp_port=fake_mail.smtp.port)
    later(monkeypatch, 6)
    assert resume(django_capture_on_commit_callbacks).emails == 1

    message.refresh_from_db()
    assert message.status == "sent"
    assert [taken.message["Message-ID"] for taken in fake_mail.received] == [f"<{message.message_id}>"]


def test_each_try_waits_longer_up_to_an_hour():
    from apps.email_inbox.queries.deliveries import retry_after

    assert [retry_after(attempts) for attempts in (1, 2, 3, 5, 9)] == [
        dt.timedelta(minutes=5),
        dt.timedelta(minutes=10),
        dt.timedelta(minutes=20),
        dt.timedelta(hours=1),
        dt.timedelta(hours=1),
    ]


def test_a_password_the_server_no_longer_accepts_stops_the_account(fake_mail, citas, reply):
    fake_mail.refuse_smtp_login("535 5.7.8 Username and Password not accepted")

    message = reply()

    message.refresh_from_db()
    assert (message.status, message.error_code) == ("failed", "email_inbox.password_rejected")
    citas.refresh_from_db()
    assert citas.status == "password_rejected"
    assert "not accepted" in citas.status_message
    assert citas.sync_due_at is None
    assert events("email_inbox.account.updated") == [{"id": str(citas.id)}]


def test_a_copy_the_mailbox_did_not_take_is_kept_later_without_sending_again(
    fake_mail, mailbox, citas, reply, monkeypatch, django_capture_on_commit_callbacks
):
    Account.objects.filter(pk=citas.pk).update(imap_port=1)

    message = reply()

    message.refresh_from_db()
    assert (message.status, message.in_sent_folder) == ("sent", False)
    assert message.next_attempt_at > timezone.now()
    Account.objects.filter(pk=citas.pk).update(imap_port=fake_mail.imap.port)
    later(monkeypatch, 6)
    resume(django_capture_on_commit_callbacks)

    message.refresh_from_db()
    assert (message.in_sent_folder, message.next_attempt_at) == (True, None)
    assert len(fake_mail.received) == 1
    assert len(mailbox.messages("Sent")) == 1


def test_one_delivery_at_a_time(reply, fake_mail, citas, luis, thread):
    out = run(
        "email_inbox.message.send",
        {"conversation_id": str(thread.id), "text": "Hola", "send_key": str(uuid.uuid4())},
        as_person(luis),
    )

    first = system("email_inbox.message.claim_delivery", {"id": str(out.id)})
    second = system("email_inbox.message.claim_delivery", {"id": str(out.id)})

    assert (first.claimed, first.step, second.claimed) == (True, "send", False)
    assert Message.objects.get(pk=out.id).status == "sending"
    assert pending() == Message.objects.get(pk=out.id).claimed_until


def test_a_delivery_that_stopped_half_way_is_handed_over_once_its_lease_ends(
    fake_mail, luis, thread, monkeypatch, django_capture_on_commit_callbacks
):
    out = run(
        "email_inbox.message.send",
        {"conversation_id": str(thread.id), "text": "Hola", "send_key": str(uuid.uuid4())},
        as_person(luis),
    )
    system("email_inbox.message.claim_delivery", {"id": str(out.id)})  # the worker stopped right after

    assert resume(django_capture_on_commit_callbacks).emails == 0
    later(monkeypatch, 11)
    assert resume(django_capture_on_commit_callbacks).emails == 1
    assert Message.objects.get(pk=out.id).status == "sent"


def test_nothing_waits_nothing_is_pending_and_a_stopped_account_waits_for_its_password(
    fake_mail, citas, luis, thread
):
    assert pending() is None
    run(
        "email_inbox.message.send",
        {"conversation_id": str(thread.id), "text": "Hola", "send_key": str(uuid.uuid4())},
        as_person(luis),
    )
    assert pending() is not None

    Account.objects.filter(pk=citas.pk).update(status="password_rejected")

    assert pending() is None
    assert system("email_inbox.delivery.resume").emails == 0


def test_an_email_waiting_with_nothing_left_to_hand_over_here_stops_waiting(
    fake_mail, thread, django_capture_on_commit_callbacks
):
    # A chat's message the code of before left waiting to be kept in the inbox, which this code no longer does.
    stale = Message.objects.create(
        account=thread.account,
        conversation=thread,
        origin="chat",
        message_id="c1@salon.example",
        sent_at=timezone.now(),
        next_attempt_at=timezone.now() - dt.timedelta(minutes=1),
    )
    assert pending() is not None

    assert resume(django_capture_on_commit_callbacks).emails == 1

    stale.refresh_from_db()
    assert (stale.next_attempt_at, stale.attempts, stale.claimed_until) == (None, 0, None)
    assert pending() is None
    assert fake_mail.received == []


def test_the_delivery_steps_are_the_systems_own(luis, thread):
    from live.errors import PermissionDenied

    with pytest.raises(PermissionDenied):
        run("email_inbox.message.claim_delivery", {"id": str(uuid.uuid4())}, as_person(luis, role="hub_owner"))
    with pytest.raises(PermissionDenied):
        run("email_inbox.delivery.resume", {}, as_person(luis, role="hub_owner"))


def test_deliver_of_an_email_nobody_can_claim_does_nothing(fake_mail):
    deliveries.deliver(A, uuid.uuid4())

    assert fake_mail.received == []


def test_the_worker_resumes_them_only_when_something_waits():
    from django.apps import apps as django_apps

    tasks = django_apps.get_app_config("email_inbox").scheduled_tasks

    assert {
        "name": "resume_deliveries",
        "operation": "email_inbox.delivery.resume",
        "cron": "*/5 * * * *",
        "catch_up": "collapse",
        "pending": "email_inbox.delivery.next_resume",
    } in tasks


def test_without_the_key_that_opens_the_password_it_is_tried_later(reply, fake_mail, settings):
    settings.FLOW_SECRETS_KEY = ""

    message = reply()

    message.refresh_from_db()
    assert (message.status, message.error_code) == ("sending", "email_inbox.no_answer")
    assert message.error_message == "Email accounts cannot be connected right now."
    assert message.next_attempt_at > timezone.now()
    assert fake_mail.received == []


def test_bcc_goes_by_the_envelope_never_in_what_leaves_and_its_sent_copy_says_it(
    fake_mail, mailbox, citas, luis, thread, django_capture_on_commit_callbacks
):
    bcc = [{"address": "jefa@salon.example", "name": "Marta"}]
    draft = run(
        "email_inbox.draft.save",
        {"send_key": str(uuid.uuid4()), "version": 0, "conversation_id": str(thread.id), "to": None, "bcc": bcc,
         "text": "El jueves a las 10."},
        as_person(luis),
    )
    going = run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("email_inbox.draft.send_now", {"id": str(going.id), "version": going.version}, as_person(luis))

    [taken] = fake_mail.received
    assert taken.recipients == ["ana@cliente.example", "jefa@salon.example"]
    assert taken.message["Bcc"] is None and b"jefa@" not in taken.data
    [copy] = mailbox.messages("Sent")
    assert b"Bcc: Marta <jefa@salon.example>" in copy.raw
