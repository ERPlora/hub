"""Opening a file of an email of a Microsoft account (``email_inbox.attachment.fetch``; EMAIL_INBOX-F10, F23): the
email is brought whole through Graph by its id at Microsoft and the file taken out of it, as from any mailbox; an email
no longer there, or Microsoft silent, says so; a grant Microsoft renews meanwhile is kept. The rows are read apart
(``base.outbound.apart``), so the tests commit what they write. Against the fake Microsoft of ``fake_microsoft``."""

import base64
import datetime as dt
from email.message import EmailMessage

import pytest
from django.utils import timezone
from live.errors import NotFound, OperationError

from apps.email_inbox import credentials
from apps.email_inbox.models import Account, Message
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_microsoft import fake_microsoft, graph_error
from base.tenancy.tests.business import A

from .conftest import HUB_DB_COMMITTED, make_microsoft_account, run

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

pytestmark = HUB_DB_COMMITTED

ADDRESS = "citas@salon.example"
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
def photo(fake_microsoft) -> tuple[Message, dict]:
    """The email with the photo, as a reading of the Microsoft mailbox kept it."""
    fake_microsoft.mailbox(ADDRESS).add("inbox", with_a_photo(), timezone.now() - dt.timedelta(days=1))
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS))
    read(A, account.id)
    message = Message.objects.get()
    fake_microsoft.requests.clear()
    return message, message.attachments[0]


def fetch(message: Message, file: dict):
    return run("email_inbox.attachment.fetch", {"conversation_id": str(message.conversation_id), "attachment_id": file["id"]})


def test_a_file_is_brought_through_graph_when_opened(fake_microsoft, photo):
    message, file = photo

    got = fetch(message, file)

    assert (got.filename, got.content_type, base64.b64decode(got.content_base64)) == ("foto.png", "image/png", PHOTO)
    assert [request.url.path for request in fake_microsoft.graph_requests()] == [
        f"/v1.0/me/messages/{message.remote_id}/$value"
    ]


def test_where_a_file_is_says_its_id_at_microsoft_and_never_the_grant(photo):
    message, file = photo

    found = run("email_inbox.attachment.locate", {"conversation_id": str(message.conversation_id), "attachment_id": file["id"]})

    assert (found.remote_id, found.part, found.account_id) == (message.remote_id, file["part"], message.account_id)
    assert Account.objects.get().grant_token not in found.model_dump_json()


def test_an_email_no_longer_in_the_microsoft_mailbox_says_so(fake_microsoft, photo):
    message, file = photo
    fake_microsoft.mailbox(ADDRESS).remove("inbox", message.remote_id)

    with pytest.raises(NotFound) as refused:
        fetch(message, file)

    assert refused.value.code == "email_inbox.attachment_gone"


def test_microsoft_silent_says_to_try_again(fake_microsoft, photo):
    message, file = photo
    fake_microsoft.answer_graph("$value", graph_error(503, "ServiceUnavailable", "Try later."))

    with pytest.raises(OperationError) as refused:
        fetch(message, file)

    assert (refused.value.status, refused.value.code) == (503, "email_inbox.mailbox_unreachable")


def test_a_grant_renewed_while_a_file_is_opened_is_kept(fake_microsoft, photo):
    message, file = photo
    before = Account.objects.get().grant_token
    fake_microsoft.expire_access_tokens()

    fetch(message, file)

    after = Account.objects.get().grant_token
    assert after != before
    assert credentials.unseal(after) != credentials.unseal(before)
