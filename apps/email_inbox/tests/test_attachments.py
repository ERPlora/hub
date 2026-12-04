"""Opening a file of an email (``email_inbox.attachment.fetch``; EMAIL_INBOX-F10): brought from the mailbox when it is
opened, never kept in the Hub; one of an email the mailbox does not have yet (sent from the Hub or left by the chat) is
served from the Hub's copy. An email no longer in the mailbox, or a server that does not answer, says so; a conversation
out of reach is as if it did not exist. Nothing of the Hub's database stays open while the mailbox answers: the rows are
read apart (``base.outbound.apart``), so the tests commit what they write. Against the fake servers of ``fake_mail``."""

import base64
import datetime as dt
import socket
import uuid
from email.message import EmailMessage

import pytest
from django.db import transaction
from django.utils import timezone, translation
from live.errors import NotFound, OperationError, PermissionDenied
from live.operations import get

from apps.email_inbox import credentials, folders
from apps.email_inbox.models import Account, Message, OutgoingFile
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import HUB_DB_COMMITTED, as_person, ctx_for, make_account, make_conversation, make_message, run

#: The fixtures this module takes from the fake servers.
__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB_COMMITTED

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
PHOTO = b"\x89PNG the photo"


def with_a_photo() -> bytes:
    message = EmailMessage()
    message["From"] = "Ana <ana@cliente.example>"
    message["To"] = ADDRESS
    message["Subject"] = "La foto"
    message["Message-ID"] = "<foto@cliente.example>"
    message.set_content("Te mando la foto.")
    message.add_attachment(PHOTO, maintype="image", subtype="png", filename="foto.png")
    return message.as_bytes()


@pytest.fixture
def account(fake_mail, mailbox):
    return make_account(
        ADDRESS,
        **fake_mail.account_fields(ADDRESS),
        password_token=credentials.seal(PASSWORD),
        sync_due_at=timezone.now(),
    )


@pytest.fixture
def photo(mailbox, account) -> tuple[Message, dict]:
    """The email with the photo, as a reading of the mailbox kept it."""
    mailbox.add("INBOX", with_a_photo(), internal_date=timezone.now() - dt.timedelta(days=1))
    read(A, account.id)
    message = Message.objects.get()
    return message, message.attachments[0]


def fetch(message: Message, file: dict, ctx=None):
    payload = {"conversation_id": str(message.conversation_id), "attachment_id": file["id"]}
    return run("email_inbox.attachment.fetch", payload, ctx)


def test_a_file_is_brought_from_the_mailbox_when_opened_and_the_mailbox_does_not_change(fake_mail, photo):
    message, file = photo

    got = fetch(message, file)

    assert (got.filename, got.content_type, base64.b64decode(got.content_base64)) == ("foto.png", "image/png", PHOTO)
    assert fake_mail.changes() == []
    assert {command.name for command in fake_mail.commands} & {"SELECT", "STORE", "UID STORE"} == set()


def test_an_email_no_longer_in_the_mailbox_says_so(mailbox, photo):
    message, file = photo
    mailbox.remove("INBOX", message.uid)

    with pytest.raises(NotFound) as refused:
        fetch(message, file)

    assert refused.value.code == "email_inbox.attachment_gone"
    assert str(refused.value) == "This email is no longer in the mailbox."


def test_it_says_so_in_spanish_too(mailbox, photo):
    message, file = photo
    mailbox.remove("INBOX", message.uid)

    with translation.override("es"), pytest.raises(NotFound) as refused:
        fetch(message, file)

    assert str(refused.value) == "Este correo ya no está en el buzón."


def test_an_email_of_a_folder_read_with_another_uidvalidity_is_no_longer_where_it_was(mailbox, photo):
    message, file = photo
    mailbox.set_uidvalidity("INBOX", 4242)

    with pytest.raises(NotFound) as refused:
        fetch(message, file)

    assert refused.value.code == "email_inbox.attachment_gone"


def test_a_server_that_does_not_answer_says_to_try_again(photo):
    message, file = photo
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        closed = probe.getsockname()[1]
    Account.objects.filter(pk=message.account_id).update(imap_port=closed)

    with pytest.raises(OperationError) as refused:
        fetch(message, file)

    assert (refused.value.status, refused.value.code) == (503, "email_inbox.mailbox_unreachable")
    with translation.override("es"), pytest.raises(OperationError) as en_espanol:
        fetch(message, file)
    assert str(en_espanol.value) == "No se ha podido traer el adjunto del buzón. Inténtalo de nuevo en unos minutos."


def test_a_mailbox_inside_says_to_try_again_and_is_never_connected_to(fake_mail, photo, settings):
    message, file = photo
    settings.EMAIL_INBOX_TRUSTED_ADDRESSES = []
    before = len(fake_mail.commands)

    with pytest.raises(OperationError) as refused:
        fetch(message, file)

    assert (refused.value.status, refused.value.code) == (503, "email_inbox.mailbox_unreachable")
    assert len(fake_mail.commands) == before


def test_a_file_the_mailbox_does_not_have_yet_is_served_from_the_hubs_copy(fake_mail, account):
    conversation = make_conversation(account)
    file_id = uuid.uuid7()
    message = make_message(
        conversation,
        "hub1@salon.example",
        direction="outbound",
        origin="hub",
        status="queued",
        attachments=[{"id": str(file_id), "name": "presupuesto.pdf", "content_type": "application/pdf", "size": 8,
                      "content_id": "", "part": ""}],
    )
    OutgoingFile.objects.create(
        id=file_id, account=account, message=message, name="presupuesto.pdf", content_type="application/pdf",
        size=8, content=b"%PDF-1.7",
    )

    got = fetch(message, message.attachments[0])

    assert (got.filename, base64.b64decode(got.content_base64)) == ("presupuesto.pdf", b"%PDF-1.7")
    assert not [command for command in fake_mail.commands if command.name == "LOGIN"]


def test_a_file_the_email_does_not_have_is_no_longer_there(photo):
    message, _file = photo

    with pytest.raises(NotFound) as refused:
        fetch(message, {"id": str(uuid.uuid7())})

    assert refused.value.code == "email_inbox.attachment_gone"


def test_a_conversation_of_an_account_out_of_reach_is_as_if_it_did_not_exist(make_user, photo):
    message, file = photo

    with pytest.raises(NotFound) as refused:
        fetch(message, file, as_person(make_user("ana")))

    assert refused.value.code == "email_inbox.no_access"


def test_whoever_cannot_read_the_inbox_cannot_open_a_file(photo):
    message, file = photo

    with pytest.raises(PermissionDenied):
        fetch(message, file, ctx_for("hub_none"))


def test_nothing_of_the_hubs_database_is_held_while_the_mailbox_answers(photo, monkeypatch):
    message, file = photo
    held = []
    real = folders.fetch_whole

    def answers(client, uid):
        held.append(transaction.get_connection(current_alias()).in_atomic_block)
        return real(client, uid)

    monkeypatch.setattr(folders, "fetch_whole", answers)

    assert base64.b64decode(fetch(message, file).content_base64) == PHOTO
    assert held == [False]
    assert get("email_inbox.attachment.fetch").database is False


def test_where_a_file_is_says_where_the_mailbox_has_it_and_never_the_password(photo):
    message, file = photo
    payload = {"conversation_id": str(message.conversation_id), "attachment_id": file["id"]}

    where = run("email_inbox.attachment.locate", payload)

    assert (where.name, where.folder, where.uid, where.part, where.content_base64) == (
        "foto.png", "INBOX", message.uid, file["part"], None
    )
    assert where.account_id == message.account_id
    assert not {"password", "password_token"} & set(where.model_dump())
