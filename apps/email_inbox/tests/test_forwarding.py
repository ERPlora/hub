"""Forwarding an email (EMAIL_INBOX-F32): a new email of an account the person reaches, with the forwarded email quoted
below its text and the files of it the person keeps, which are never kept in the Hub: the delivery brings them from the
forwarded email's mailbox. A file no longer there leaves the email «Not sent» with why; a mailbox that does not answer
is asked again later. Against the fake mail servers of ``fake_mail``."""

import datetime as dt
import uuid

import pydantic
import pytest
from django.utils import timezone
from live.errors import InvalidPayload, NotFound

from apps.email_inbox import credentials
from apps.email_inbox.models import Account, AccountAccess, Conversation, Draft, Message
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from apps.email_inbox.tests.mailbox_samples import PHOTO, with_a_photo
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import HUB_DB, as_person, make_account, make_conversation, make_message, run, system

__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
GESTORIA = {"address": "gestoria@asesores.example", "name": "Gestoría"}


@pytest.fixture
def citas(fake_mail, mailbox, luis, ana):
    return make_account(
        ADDRESS,
        people=(luis.person, ana.person),
        password_token=credentials.seal(PASSWORD),
        **fake_mail.account_fields(ADDRESS),
    )


@pytest.fixture
def photo(mailbox, citas) -> Message:
    """Ana's email with a photo, as a reading of the mailbox kept it."""
    mailbox.add("INBOX", with_a_photo(), internal_date=timezone.now() - dt.timedelta(days=1))
    read(A, citas.id)
    return Message.objects.get()


def forward(user, source: Message, **fields):
    payload = {
        "send_key": str(uuid.uuid4()),
        "version": 0,
        "account_id": str(source.account_id),
        "forward_of_id": str(source.id),
        "to": [GESTORIA],
        "subject": "Fwd: La foto",
        "text": "Te reenvío la foto de Ana.",
        **fields,
    }
    return run("email_inbox.draft.save", payload, as_person(user))


def leave(user, draft, django_capture_on_commit_callbacks) -> Message:
    """«Send», then what the screen asks when its notice ends; the delivery runs after the COMMIT."""
    going = run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(user))
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        left = run("email_inbox.draft.send_now", {"id": str(going.id), "version": going.version}, as_person(user))
    return Message.objects.get(pk=left.message_id)


# ── Starting it ─────────────────────────────────────────────────────────────────────────────────────────────────────


def test_a_forward_carries_the_email_and_all_its_files(photo, luis):
    draft = forward(luis, photo)

    assert (draft.forward_of.id, draft.conversation_id) == (photo.id, None)
    assert [(file.name, file.size, file.forwarded) for file in draft.attachments] == [("foto.png", len(PHOTO), True)]
    assert Draft.objects.get(pk=draft.id).forward_files == [photo.attachments[0]["id"]]


def test_a_file_left_out_at_a_later_save_no_longer_goes(photo, luis):
    draft = forward(luis, photo)

    again = forward(luis, photo, send_key=str(draft.send_key), version=draft.version, kept_files=[])

    assert (again.attachments, again.version) == ([], draft.version + 1)
    assert Draft.objects.get(pk=draft.id).forward_files == []


def test_a_file_kept_at_a_later_save_still_goes(photo, luis):
    draft = forward(luis, photo)
    kept = [str(file.id) for file in draft.attachments]

    again = forward(luis, photo, send_key=str(draft.send_key), version=draft.version, kept_files=kept)

    assert [file.name for file in again.attachments] == ["foto.png"]
    assert again.version == draft.version


def test_an_email_out_of_reach_is_not_forwarded(citas, luis, make_user):
    other = make_account("pedidos@salon.example")
    source = make_message(make_conversation(other, "eva@cliente.example"), "m9@cliente.example")

    with pytest.raises(NotFound):
        forward(luis, source, account_id=str(citas.id))

    assert not Draft.objects.exists()


def test_a_forward_is_a_new_email_never_a_reply(photo, luis):
    with pytest.raises(pydantic.ValidationError):
        forward(luis, photo, conversation_id=str(photo.conversation_id))


TOO_HEAVY = "The attachments may weigh 0 MB at most."


def test_an_email_too_heavy_to_send_is_forwarded_once_its_files_are_taken_off(photo, luis, monkeypatch):
    monkeypatch.setattr("apps.email_inbox.services.draft_sending.MAX_ATTACHMENTS", len(PHOTO) - 1)
    draft = forward(luis, photo)
    assert [file.name for file in draft.attachments] == ["foto.png"]

    with pytest.raises(InvalidPayload) as refused:
        run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis))
    assert refused.value.fields == {"attachments": TOO_HEAVY}

    lighter = forward(luis, photo, send_key=str(draft.send_key), version=draft.version, kept_files=[])
    going = run("email_inbox.draft.send", {"id": str(draft.id), "version": lighter.version}, as_person(luis))
    assert going.id == draft.id


def test_one_too_heavy_is_not_scheduled_either(photo, luis, monkeypatch):
    monkeypatch.setattr("apps.email_inbox.services.draft_sending.MAX_ATTACHMENTS", len(PHOTO) - 1)
    draft = forward(luis, photo)
    at = timezone.now() + dt.timedelta(hours=1)

    with pytest.raises(InvalidPayload) as refused:
        run("email_inbox.draft.schedule", {"id": str(draft.id), "version": draft.version, "send_at": at.isoformat()},
            as_person(luis))

    assert refused.value.fields == {"attachments": TOO_HEAVY}
    assert Draft.objects.get(pk=draft.id).status == "draft"


# ── Leaving ─────────────────────────────────────────────────────────────────────────────────────────────────────────


def test_it_leaves_in_a_new_conversation_with_the_email_quoted_and_its_file_brought_from_the_mailbox(
    fake_mail, photo, luis, django_capture_on_commit_callbacks
):
    message = leave(luis, forward(luis, photo), django_capture_on_commit_callbacks)

    conversation = Conversation.objects.get(pk=message.conversation_id)
    assert (conversation.contact_address, conversation.subject) == ("gestoria@asesores.example", "Fwd: La foto")
    assert conversation.pk != photo.conversation_id
    assert (message.status, message.in_reply_to) == ("sent", "")
    assert message.quoted.splitlines()[:2] == ["---------- Forwarded message ----------", "From: Ana <ana@cliente.example>"]
    [taken] = fake_mail.received
    sent = taken.message
    assert taken.recipients == ["gestoria@asesores.example"]
    assert "Te mando la foto." in sent.get_body(("plain",)).get_content()
    assert [(part.get_filename(), part.get_content()) for part in sent.iter_attachments()] == [("foto.png", PHOTO)]
    assert fake_mail.changes() == []


def test_a_file_no_longer_in_the_mailbox_leaves_it_not_sent_with_why(
    mailbox, photo, luis, django_capture_on_commit_callbacks
):
    draft = forward(luis, photo)
    mailbox.remove("INBOX", photo.uid)

    message = leave(luis, draft, django_capture_on_commit_callbacks)

    assert (message.status, message.error_code) == ("failed", "email_inbox.forwarded_file_gone")
    assert message.error_message == "The file foto.png of the forwarded email is no longer in the mailbox."
    assert message.next_attempt_at is None


def test_a_mailbox_that_does_not_answer_is_asked_again_later_and_stops_no_account(
    fake_mail, photo, luis, django_capture_on_commit_callbacks
):
    draft = forward(luis, photo)
    fake_mail.refuse_imap_login("NO [AUTHENTICATIONFAILED] Invalid credentials")

    message = leave(luis, draft, django_capture_on_commit_callbacks)

    assert (message.status, message.error_code) == ("sending", "email_inbox.no_answer")
    assert message.next_attempt_at is not None
    assert Account.objects.get(pk=photo.account_id).status == Account.Status.CONNECTED
    assert fake_mail.received == []


def sent_after_its_email_left(user, source: Message, **fields):
    """A forward of ``source`` sent, ``source`` gone from the inbox, and what the screen asks when «Undo» ends."""
    draft = forward(user, source, **fields)
    going = run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(user))
    Message.objects.filter(pk=source.pk).delete()
    left = run("email_inbox.draft.send_now", {"id": str(going.id), "version": going.version}, as_person(user))
    return draft, left


def test_an_email_that_left_the_inbox_keeps_its_forward_from_leaving_with_why(photo, luis):
    draft, left = sent_after_its_email_left(luis, photo)

    assert (left.left, left.reason) == (False, "The email it forwards is no longer in the inbox.")
    assert Draft.objects.get(pk=draft.id).status == "draft"


@pytest.fixture
def plain(citas) -> Message:
    """Lucía's email without files."""
    conversation = make_conversation(citas, "lucia@cliente.example", subject="Cena")
    return make_message(conversation, "l1@cliente.example", from_address="lucia@cliente.example", subject="Cena",
                        text="Somos ocho.")


def test_a_forward_without_files_whose_email_left_the_inbox_goes_back_with_why_and_keeps_what_was_written(
    plain, luis
):
    draft, left = sent_after_its_email_left(luis, plain, text="Te reenvío lo de Lucía.")

    assert (left.left, left.reason) == (False, "The email it forwards is no longer in the inbox.")
    kept = Draft.objects.get(pk=draft.id)
    assert (kept.status, kept.error_message, kept.text) == (
        "draft", "The email it forwards is no longer in the inbox.", "Te reenvío lo de Lucía."
    )
    assert not Message.objects.filter(send_key=draft.send_key).exists()


def test_a_scheduled_forward_without_files_whose_email_left_the_inbox_is_not_sent_and_says_why(
    plain, luis, clock, django_capture_on_commit_callbacks
):
    draft = forward(luis, plain, text="Te reenvío lo de Lucía.")
    at = timezone.now() + dt.timedelta(hours=1)
    run("email_inbox.draft.schedule", {"id": str(draft.id), "version": draft.version, "send_at": at.isoformat()},
        as_person(luis))
    Message.objects.filter(pk=plain.pk).delete()
    clock(3600)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.draft.send_due")

    kept = Draft.objects.get(pk=draft.id)
    assert (kept.status, kept.error_message, kept.text) == (
        "failed", "The email it forwards is no longer in the inbox.", "Te reenvío lo de Lucía."
    )
    assert not Message.objects.filter(send_key=draft.send_key).exists()


def test_the_draft_says_it_forwards_an_email_also_once_its_email_is_out_of_reach(plain, luis, ana):
    draft = forward(luis, plain)
    assert (draft.forward, draft.forward_of.id) == (True, plain.id)
    Message.objects.filter(pk=plain.pk).delete()

    read = run("email_inbox.draft.get", {"id": str(draft.id)}, as_person(luis))

    assert (read.forward, read.forward_of) == (True, None)


def test_a_new_email_is_no_forward(citas, luis):
    draft = run("email_inbox.draft.save", {"send_key": str(uuid.uuid4()), "version": 0, "account_id": str(citas.id),
                                           "to": [GESTORIA], "subject": "Pedido"}, as_person(luis))

    assert (draft.forward, draft.forward_of) == (False, None)


def test_whoever_no_longer_reaches_the_forwarded_email_does_not_send_it(photo, luis, make_user):
    pedidos = make_account("pedidos@salon.example", people=(luis.person,))
    draft = forward(luis, photo, account_id=str(pedidos.id))
    going = run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis))
    AccountAccess.objects.filter(account_id=photo.account_id, person=luis.person).delete()

    left = run("email_inbox.draft.send_now", {"id": str(going.id), "version": going.version}, as_person(luis))

    assert (left.left, left.reason) == (False, f"Whoever wrote it no longer has access to {ADDRESS}.")


def test_a_scheduled_forward_leaves_at_its_time_with_its_bcc_and_its_file(
    fake_mail, photo, luis, clock, django_capture_on_commit_callbacks
):
    draft = forward(luis, photo, bcc=[{"address": "jefa@salon.example", "name": "Marta"}])
    at = timezone.now() + dt.timedelta(hours=1)
    run("email_inbox.draft.schedule", {"id": str(draft.id), "version": draft.version, "send_at": at.isoformat()},
        as_person(luis))
    clock(3600)

    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.draft.send_due")

    message = Message.objects.get(send_key=draft.send_key)
    assert (message.status, message.bcc) == ("sent", [{"address": "jefa@salon.example", "name": "Marta"}])
    [taken] = fake_mail.received
    assert taken.recipients == ["gestoria@asesores.example", "jefa@salon.example"]
    assert taken.message["Bcc"] is None
    assert [part.get_filename() for part in taken.message.iter_attachments()] == ["foto.png"]


def test_a_forward_just_sent_from_the_hub_is_forwarded_again_with_the_file_of_the_first_email(
    fake_mail, photo, luis, django_capture_on_commit_callbacks
):
    first = leave(luis, forward(luis, photo), django_capture_on_commit_callbacks)
    assert first.attachments[0]["part"] == ""

    again = leave(luis, forward(luis, first, to=[{"address": "eva@asesores.example", "name": ""}]),
                  django_capture_on_commit_callbacks)

    assert (again.status, again.error_code) == ("sent", "")
    _first, taken = fake_mail.received
    assert [(part.get_filename(), part.get_content()) for part in taken.message.iter_attachments()] == [("foto.png", PHOTO)]


def test_the_file_of_a_forward_of_a_forward_opens_from_the_first_email(
    fake_mail, photo, luis, django_capture_on_commit_callbacks
):
    first = leave(luis, forward(luis, photo), django_capture_on_commit_callbacks)
    draft = forward(luis, first, to=[{"address": "eva@asesores.example", "name": ""}])
    again = leave(luis, draft, django_capture_on_commit_callbacks)

    found = run(
        "email_inbox.attachment.locate",
        {"conversation_id": str(again.conversation_id), "attachment_id": again.attachments[0]["id"]},
        as_person(luis),
    )

    assert (found.name, found.uid, found.part) == ("foto.png", photo.uid, photo.attachments[0]["part"])


def test_a_forwarded_file_does_not_open_through_an_email_out_of_reach(photo, luis, ana, citas):
    first = forward(luis, photo)
    run("email_inbox.draft.send", {"id": str(first.id), "version": first.version}, as_person(luis))
    left = run("email_inbox.draft.send_now", {"id": str(first.id), "version": first.version + 1}, as_person(luis))
    [file] = Message.objects.get(pk=left.message_id).attachments
    pedidos = make_account("pedidos@salon.example", people=(ana.person,))
    Message.objects.filter(pk=left.message_id).update(account=pedidos)
    Conversation.objects.filter(pk=left.conversation_id).update(account=pedidos)
    AccountAccess.objects.filter(account=citas, person=ana.person).delete()

    with pytest.raises(NotFound):
        run("email_inbox.attachment.locate",
            {"conversation_id": str(left.conversation_id), "attachment_id": file["id"]}, as_person(ana))


# ── Opening its file ────────────────────────────────────────────────────────────────────────────────────────────────


def test_its_file_opens_from_the_forwarded_email_until_its_own_copy_is_read(photo, luis):
    draft = forward(luis, photo)
    run("email_inbox.draft.send", {"id": str(draft.id), "version": draft.version}, as_person(luis))
    left = run("email_inbox.draft.send_now", {"id": str(draft.id), "version": draft.version + 1}, as_person(luis))
    [file] = Message.objects.get(pk=left.message_id).attachments

    found = run(
        "email_inbox.attachment.locate",
        {"conversation_id": str(left.conversation_id), "attachment_id": file["id"]},
        as_person(luis),
    )

    assert (found.name, found.uid, found.part) == ("foto.png", photo.uid, photo.attachments[0]["part"])
