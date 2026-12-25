"""A scheduled email the account's server does not take at its time (EMAIL_INBOX-F28, F30), against the fake mail
servers: the password changed in the mailbox after the inbox last read it, so the inbox did not know yet and handed the
email to the server, which refused it. It never left: it is back in «Scheduled» as «Not sent» with why, in the language
of whoever scheduled it, its conversation says so and only they are told; its files come back with it, and «Retry»
sends it once, when the password is corrected. Until the server answers it is in no list, and once the server takes
it, it is gone. One sent with «Undo» that the server refuses stays «Not sent» in its thread (F12)."""

import base64
import datetime as dt

import pytest
from live.errors import Conflict, NotFound

from apps.email_inbox import credentials
from apps.email_inbox.models import Account, Conversation, Draft, Message
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from base.tenancy.context import current_alias

from .conftest import HUB_DB, MAILBOX, MAILBOX_PASSWORD, NOW, as_person, events, make_account, run, system
from .drafting import act, leave_now, save, schedule, send, written

__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB

AT = NOW + dt.timedelta(hours=20)
HOURS_20 = 20 * 3600
WRONG_PASSWORD = "535 5.7.8 Authentication credentials invalid"
STOPPED = {
    "en": "The account citas@salon.example no longer accepts its password: until it is corrected, no email arrives or "
    "leaves from it.",
    "es": "La cuenta citas@salon.example ha dejado de aceptar la contraseña: hasta que se corrija no llega su correo ni "
    "sale nada desde ella.",
}


@pytest.fixture
def citas(fake_mail, mailbox, luis, ana):
    """citas@ on the fake mail servers, with the mailbox's password: Luis and Ana see it."""
    fields = fake_mail.account_fields(MAILBOX)
    return make_account(MAILBOX, people=(luis.person, ana.person), password_token=credentials.seal(MAILBOX_PASSWORD), **fields)


@pytest.fixture
def at_its_time(clock, django_capture_on_commit_callbacks):
    """The worker's task of every minute at the scheduled time, and the deliveries after its COMMIT."""

    def run_due() -> int:
        clock(HOURS_20)
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return system("email_inbox.draft.send_due", {}).emails

    return run_due


def scheduled(user) -> list:
    return run("email_inbox.draft.list", {"scheduled": True}, as_person(user)).rows


def test_a_password_changed_in_the_mailbox_brings_it_back_not_sent_and_told(fake_mail, at_its_time, citas, lucia, luis, ana):
    later = schedule(luis, written(luis, lucia), AT)
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)

    assert at_its_time() == 1

    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.send_at, row.error_message) == ("failed", AT, STOPPED["en"])
    assert [(one.id, one.status, one.error) for one in scheduled(luis)] == [(later.id, "failed", STOPPED["en"])]
    assert events("email_inbox.draft.failed") == [
        {"id": str(later.id), "conversation_id": str(lucia.id), "account_id": str(citas.id)}
    ]
    told = {user.username: run("email_inbox.draft.count_failed", {}, as_person(user)).count for user in (luis, ana)}
    assert told == {"luis": 1, "ana": 0}
    # It never left: its thread and its row show the conversation as it was, and what is not sent.
    assert not Message.objects.filter(direction="outbound").exists()
    conversation = run("email_inbox.conversation.list", {}, as_person(ana)).rows[0]
    assert (conversation.scheduled_state, conversation.last_message_preview) == ("failed", "¿Tenéis sitio el viernes?")
    assert run("email_inbox.conversation.count_awaiting_reply", {}, as_person(ana)).count == 1
    assert Account.objects.get(pk=citas.pk).status == "password_rejected"


def test_a_new_email_comes_back_without_the_conversation_it_had_started(fake_mail, at_its_time, citas, lucia, luis):
    new = save(luis, account_id=str(citas.id), to=[{"address": "toallas@proveedor.example"}], subject="Pedido de toallas")
    later = schedule(luis, new, AT)
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)

    at_its_time()

    row = Draft.objects.get(pk=later.id)
    assert (row.status, row.conversation_id, row.subject) == ("failed", None, "Pedido de toallas")
    assert list(Conversation.objects.values_list("pk", flat=True)) == [lucia.id]


def test_the_others_of_the_account_handed_at_the_same_time_come_back_with_it(fake_mail, at_its_time, citas, lucia, luis):
    reply = schedule(luis, written(luis, lucia), AT)
    new = save(luis, account_id=str(citas.id), to=[{"address": "toallas@proveedor.example"}], subject="Pedido de toallas")
    order = schedule(luis, new, AT, language="es")
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)

    assert at_its_time() == 2

    # The first refusal stops the account and nothing else is handed to its server: none is left waiting out of sight.
    rows = {row.pk: (row.status, row.error_message) for row in Draft.objects.all()}
    assert rows == {reply.id: ("failed", STOPPED["en"]), order.id: ("failed", STOPPED["es"])}
    assert {one.id for one in scheduled(luis)} == {reply.id, order.id}
    assert run("email_inbox.draft.count_failed", {}, as_person(luis)).count == 2
    assert not Message.objects.filter(direction="outbound").exists()
    assert list(Conversation.objects.values_list("pk", flat=True)) == [lucia.id]


def test_a_scheduled_one_handed_with_one_sent_with_undo_that_stops_the_account_comes_back(
    fake_mail, at_its_time, citas, lucia, luis
):
    going = send(luis, written(luis, lucia))
    new = save(luis, account_id=str(citas.id), to=[{"address": "toallas@proveedor.example"}], subject="Pedido de toallas")
    order = schedule(luis, new, AT)
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)

    assert at_its_time() == 2

    assert Message.objects.get(pk=going.id).status == "failed"
    assert [(one.id, one.status, one.error) for one in scheduled(luis)] == [(order.id, "failed", STOPPED["en"])]
    assert not Message.objects.filter(pk=order.id).exists()


def test_one_refused_for_another_reason_leaves_the_others_on_their_way(fake_mail, at_its_time, citas, lucia, luis):
    reply = schedule(luis, written(luis, lucia), AT)
    new = save(luis, account_id=str(citas.id), to=[{"address": "toallas@proveedor.example"}], subject="Pedido de toallas")
    order = schedule(luis, new, AT)
    fake_mail.reject_recipient("lucia@cliente.example", "552 5.3.4 Message size exceeds fixed limit")

    assert at_its_time() == 2

    assert [one.id for one in scheduled(luis)] == [reply.id]
    assert Message.objects.get(pk=order.id).status == "sent"


def test_why_it_came_back_is_in_the_language_it_was_scheduled_in(fake_mail, at_its_time, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT, language="es")
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)

    at_its_time()

    assert Draft.objects.get(pk=later.id).error_message == STOPPED["es"]


def test_what_the_server_refuses_for_another_reason_comes_back_with_what_it_said(fake_mail, at_its_time, citas, lucia, luis):
    later = schedule(luis, written(luis, lucia), AT)
    fake_mail.reject_recipient("lucia@cliente.example", "552 5.3.4 Message size exceeds fixed limit")

    at_its_time()

    row = Draft.objects.get(pk=later.id)
    assert row.status == "failed"
    assert "Message size exceeds fixed limit" in row.error_message
    assert not Message.objects.filter(direction="outbound").exists()
    assert Account.objects.get(pk=citas.pk).status == "connected"


def test_its_files_come_back_with_it_and_leave_when_it_is_sent_again(
    fake_mail, at_its_time, citas, lucia, luis, django_capture_on_commit_callbacks
):
    menu = {"name": "menu.pdf", "content_type": "application/pdf", "data": base64.b64encode(b"%PDF-menu").decode()}
    later = schedule(luis, written(luis, lucia, attachments=[menu]), AT)
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)
    at_its_time()

    row = Draft.objects.get(pk=later.id)
    assert list(row.files.values_list("name", flat=True)) == ["menu.pdf"]

    fake_mail.refuse_smtp_login(None)
    Account.objects.filter(pk=citas.pk).update(status=Account.Status.CONNECTED, status_message="")
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = leave_now(luis, row)

    assert out.left
    sent = Message.objects.get(pk=later.id)
    assert (sent.status, sent.send_key, [file["name"] for file in sent.attachments]) == ("sent", row.send_key, ["menu.pdf"])
    [taken] = fake_mail.received
    assert taken.message["Message-ID"] == f"<{sent.message_id}>"
    assert [part.get_filename() for part in taken.message.iter_attachments()] == ["menu.pdf"]
    assert not Draft.objects.exists()
    assert scheduled(luis) == []


def test_while_the_server_has_not_answered_it_is_in_no_list_and_once_taken_it_is_gone(
    fake_mail, clock, citas, lucia, luis, django_capture_on_commit_callbacks
):
    later = schedule(luis, written(luis, lucia), AT)
    clock(HOURS_20)

    assert system("email_inbox.draft.send_due", {}).emails == 1

    assert scheduled(luis) == []
    assert run("email_inbox.draft.for_conversation", {"conversation_id": str(lucia.id)}, as_person(luis)).scheduled == []
    assert Message.objects.get(pk=later.id).status == "queued"
    with pytest.raises(Conflict) as already:
        act("cancel_send", luis, later)
    assert already.value.code == "email_inbox.already_sent"
    with pytest.raises(NotFound):
        act("get", luis, later)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.delivery.resume")

    assert Message.objects.get(pk=later.id).status == "sent"
    assert not Draft.objects.exists()
    assert events("email_inbox.draft.failed") == []


def test_one_sent_with_undo_that_the_server_refuses_stays_not_sent_in_its_thread(
    fake_mail, clock, citas, lucia, luis, django_capture_on_commit_callbacks
):
    going = send(luis, written(luis, lucia))
    fake_mail.refuse_smtp_login(WRONG_PASSWORD)
    clock(10)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.draft.send_due", {})

    assert (Message.objects.get(pk=going.id).status, Draft.objects.exists()) == ("failed", False)
    assert events("email_inbox.draft.failed") == []
