"""What the inbox's tests share whatever way the Hub reaches a mailbox (IMAP and SMTP, or Microsoft Graph): the emails
they put in it, reading it again, what an answer in a thread leaves, and the reply a person sends from a conversation
(``luis``, ``thread`` and ``reply``, which take the module's own ``citas`` account)."""

import datetime as dt
import uuid
from email.message import EmailMessage

import pytest
from django.utils import timezone

from apps.email_inbox import events as names
from apps.email_inbox.models import Account, Conversation, Message
from apps.email_inbox.services.reading import read
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import MAILBOX, as_person, events, make_conversation, make_message, run

PHOTO = b"\x89PNG the photo"


def an_email(number: int, *, sender: str = "ana@cliente.example", to: str = MAILBOX, extra: str = "") -> bytes:
    return (
        f"From: Ana <{sender}>\r\nTo: {to}\r\nSubject: Hola {number}\r\nMessage-ID: <m{number}@cliente.example>\r\n"
        f"Date: Wed, 14 Oct 2026 09:{number:02d}:00 +0000\r\n{extra}\r\nTexto {number}\r\n"
    ).encode()


def with_a_photo() -> bytes:
    message = EmailMessage()
    message["From"] = "Ana <ana@cliente.example>"
    message["To"] = MAILBOX
    message["Subject"] = "La foto"
    message["Message-ID"] = "<foto@cliente.example>"
    message.set_content("Te mando la foto.")
    message.add_attachment(PHOTO, maintype="image", subtype="png", filename="foto.png")
    return message.as_bytes()


def days_ago(days: float) -> dt.datetime:
    return timezone.now().replace(microsecond=0) - dt.timedelta(days=days)


def read_again(account: Account) -> Account:
    read(A, account.id)
    account.refresh_from_db()
    return account


def assert_the_answer_reopened_its_thread() -> None:
    """After an email of the other side and the business's answer to it came into a thread of one email."""
    conversation = Conversation.objects.get()
    assert conversation.messages.count() == 3
    assert (conversation.status, conversation.unread_count, conversation.last_message_direction) == (
        "open",
        1,
        "outbound",
    )
    assert len(events(names.MESSAGE_RECEIVED)) == 2


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", last_name="Gil")


@pytest.fixture
def thread(citas):
    conversation = make_conversation(citas, "ana@cliente.example", contact_name="Ana López", subject="Cita")
    make_message(conversation, "m1@cliente.example", from_address="ana@cliente.example", from_name="Ana López",
                 subject="Cita", text="¿Tenéis hueco el jueves?")
    return conversation


@pytest.fixture
def reply(luis, thread, django_capture_on_commit_callbacks):
    """``reply(**more)``: a reply in ``thread``, kept and, after the COMMIT, handed over."""

    def send(**more):
        payload = {"conversation_id": str(thread.id), "text": "El jueves a las 10.", "send_key": str(uuid.uuid4()), **more}
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            out = run("email_inbox.message.send", payload, as_person(luis))
        return Message.objects.get(pk=out.id)

    return send
