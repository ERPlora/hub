"""What the business's chat leaves in the inbox (``email_inbox.message.receive``): its visitor's message kept as an email
received in a conversation of the chat's own, and its copy put into the mailbox's inbox after the COMMIT, from the
customer at the account's address and marked automatic; against the fake mail servers."""

import base64
import datetime as dt
import email
import uuid
from email import policy

import pydantic
import pytest
from django.utils import timezone
from live.errors import NotFound, PermissionDenied

from apps.customer.models import Customer
from apps.email_inbox import credentials
from apps.email_inbox.models import Account, Conversation, Message, OutgoingFile
from apps.email_inbox.tests.fake_mail import fake_mail, fake_mail_certificate
from base.tenancy.context import current_alias

from .conftest import HUB_DB, as_person, events, make_account, make_conversation, run, system

__all__ = ["fake_mail", "fake_mail_certificate"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"
PASSWORD = "app-password"
FOOTER = "Sigue la conversación en el chat: https://salon.example/chat/abc"


@pytest.fixture
def mailbox(fake_mail):
    return fake_mail.add_user(ADDRESS, PASSWORD)


@pytest.fixture
def citas(fake_mail, mailbox):
    return make_account(
        ADDRESS, is_chat=True, password_token=credentials.seal(PASSWORD), **fake_mail.account_fields(ADDRESS)
    )


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def said(account, **more) -> dict:
    return {
        "account_id": str(account.id),
        "from_name": "Ana López",
        "from_address": "ana@cliente.example",
        "subject": "Cita para el jueves",
        "text": "¿Tenéis hueco el jueves?",
        "reply_footer": FOOTER,
        "client_key": str(uuid.uuid4()),
        **more,
    }


@pytest.fixture
def receive(django_capture_on_commit_callbacks):
    """``receive(payload)``: the chat's message kept and, after the COMMIT, put into the mailbox's inbox."""

    def keep(payload):
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            return system("email_inbox.message.receive", payload)

    return keep


def test_the_first_message_starts_a_conversation_of_the_chat(citas, receive):
    card = Customer.objects.create(name="Ana López", email="ana@cliente.example")

    out = receive(said(citas, attachments=[{"name": "foto.jpg", "content_type": "image/jpeg", "data": b64(b"jpeg")}]))

    conversation = Conversation.objects.get(pk=out.conversation_id)
    assert (conversation.account, conversation.channel, conversation.status, conversation.view) == (
        citas, "chat", "open", "important"
    )
    assert (conversation.contact_address, conversation.contact_name, conversation.subject) == (
        "ana@cliente.example", "Ana López", "Cita para el jueves"
    )
    assert (conversation.customer, conversation.unread_count, conversation.reply_footer) == (card, 1, FOOTER)
    assert (conversation.last_message_direction, conversation.has_attachments) == ("inbound", True)
    message = Message.objects.get(pk=out.message_id)
    assert (message.direction, message.origin, message.status) == ("inbound", "chat", "received")
    assert (message.from_address, message.from_name, message.text) == (
        "ana@cliente.example", "Ana López", "¿Tenéis hueco el jueves?"
    )
    assert message.reply_to == [{"address": "ana@cliente.example", "name": "Ana López"}]
    [file] = OutgoingFile.objects.filter(message=message)
    assert (file.name, bytes(file.content)) == ("foto.jpg", b"jpeg")
    assert message.attachments[0]["id"] == str(file.id)
    assert events("email_inbox.message.received") == [
        {"id": str(message.id), "conversation_id": str(conversation.id), "account_id": str(citas.id)}
    ]


def test_its_copy_goes_into_the_mailboxs_inbox_from_the_customer_and_automatic(citas, mailbox, receive, fake_mail):
    out = receive(said(citas))

    [kept] = mailbox.messages("INBOX")
    copy = email.message_from_bytes(kept.raw, policy=policy.default)
    message = Message.objects.get(pk=out.message_id)
    assert copy["Message-ID"] == f"<{message.message_id}>" == f"<{message.send_key}@salon.example>"
    assert (copy["From"].addresses[0].display_name, copy["From"].addresses[0].addr_spec) == ("Ana López", ADDRESS)
    assert copy["Reply-To"].addresses[0].addr_spec == "ana@cliente.example"
    assert copy["To"].addresses[0].addr_spec == ADDRESS
    assert copy["Auto-Submitted"] == "auto-generated"
    assert kept.flags == set()
    assert message.next_attempt_at is None
    assert fake_mail.changes() == []


def test_a_later_message_follows_the_thread_and_reopens_the_conversation(citas, mailbox, receive):
    first = receive(said(citas))
    Conversation.objects.filter(pk=first.conversation_id).update(status="closed")

    second = receive(said(citas, conversation_id=str(first.conversation_id), subject="", text="¿Y a las 11?", reply_footer=""))

    conversation = Conversation.objects.get(pk=first.conversation_id)
    assert (second.conversation_id, conversation.status, conversation.unread_count) == (first.conversation_id, "open", 2)
    assert conversation.reply_footer == FOOTER
    earlier = Message.objects.get(pk=first.message_id)
    later = Message.objects.get(pk=second.message_id)
    assert (later.in_reply_to, later.references, later.subject) == (
        earlier.message_id, earlier.message_id, "Cita para el jueves"
    )
    copy = email.message_from_bytes(mailbox.messages("INBOX")[-1].raw, policy=policy.default)
    assert copy["In-Reply-To"] == f"<{earlier.message_id}>"


def test_a_new_footer_takes_the_place_of_the_old_one(citas, receive):
    first = receive(said(citas))

    receive(said(citas, conversation_id=str(first.conversation_id), reply_footer="Continue in the chat: https://x.example"))

    assert Conversation.objects.get(pk=first.conversation_id).reply_footer == "Continue in the chat: https://x.example"


def test_the_same_key_again_keeps_nothing_more(citas, mailbox, receive):
    payload = said(citas)
    first = receive(payload)

    again = receive(payload)

    assert (again.conversation_id, again.message_id) == (first.conversation_id, first.message_id)
    assert Message.objects.count() == 1
    assert len(events("email_inbox.message.received")) == 1
    assert len(mailbox.messages("INBOX")) == 1


def test_an_account_gone_or_a_conversation_of_another_is_as_if_it_did_not_exist(citas, receive):
    other = make_account("info@salon.example")

    with pytest.raises(NotFound) as gone:
        receive(said(citas, account_id=str(uuid.uuid4())))
    with pytest.raises(NotFound) as elsewhere:
        receive(said(citas, conversation_id=str(make_conversation(other).id)))

    assert gone.value.code == elsewhere.value.code == "email_inbox.no_access"
    assert not Message.objects.exists()


@pytest.mark.parametrize("files", [6 * [("a.txt", b"a")], [("big.bin", b"\0" * (20 * 1024 * 1024 + 1))]])
def test_more_files_than_the_chat_takes_are_refused_under_their_field(citas, files):
    payload = said(citas, attachments=[{"name": name, "data": b64(content)} for name, content in files])

    with pytest.raises(pydantic.ValidationError) as refused:
        system("email_inbox.message.receive", payload)

    [error] = refused.value.errors()
    assert error["loc"] == ("attachments",)


def test_a_mailbox_that_does_not_answer_gets_the_copy_later_once(
    citas, mailbox, receive, fake_mail, monkeypatch, django_capture_on_commit_callbacks
):
    Account.objects.filter(pk=citas.pk).update(imap_port=1)

    out = receive(said(citas))

    message = Message.objects.get(pk=out.message_id)
    assert message.next_attempt_at > timezone.now()
    Account.objects.filter(pk=citas.pk).update(imap_port=fake_mail.imap.port)
    moment = timezone.now() + dt.timedelta(minutes=6)
    monkeypatch.setattr(timezone, "now", lambda: moment)
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        system("email_inbox.delivery.resume")

    assert len(mailbox.messages("INBOX")) == 1
    assert Message.objects.get(pk=out.message_id).next_attempt_at is None


def test_only_the_system_keeps_the_chats_messages(citas, make_user):
    with pytest.raises(PermissionDenied):
        run("email_inbox.message.receive", said(citas), as_person(make_user("luis"), role="hub_owner"))
