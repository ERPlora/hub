"""What leaves a Microsoft account after the COMMIT (EMAIL_INBOX-F12, F13, F23), through Graph: the same email in MIME,
in one ``sendMail`` or, over 3 MB, as a draft with its files uploaded; Microsoft keeps it in Sent Items, so the Hub keeps
no copy of its own. A refusal fails the email with Microsoft's reason, Microsoft silent tries again, a grant no longer
valid stops the account; and the chat's message has no copy in a Microsoft inbox, its files staying in the Hub. Against
the fake Microsoft of ``fake_microsoft``."""

import base64
import uuid
from email import message_from_bytes, policy

import pytest

from apps.email_inbox import events as names
from apps.email_inbox.models import Message, OutgoingFile
from apps.email_inbox.tests.fake_microsoft import fake_microsoft, graph_error, token_error
from base.tenancy.context import current_alias

from .conftest import HUB_DB, as_person, events, make_conversation, make_message, make_microsoft_account, run, system

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


@pytest.fixture
def luis(make_user):
    return make_user("luis", first_name="Luis", last_name="Gil")


@pytest.fixture
def citas(fake_microsoft, luis):
    return make_microsoft_account(fake_microsoft.grant(ADDRESS), people=(luis.person,), is_chat=True)


@pytest.fixture
def thread(citas):
    conversation = make_conversation(citas, "ana@cliente.example", contact_name="Ana López", subject="Cita")
    make_message(conversation, "m1@cliente.example", from_address="ana@cliente.example", from_name="Ana López",
                 subject="Cita", text="¿Tenéis hueco el jueves?")
    return conversation


@pytest.fixture
def reply(luis, thread, django_capture_on_commit_callbacks):
    """``reply(**more)``: a reply in ``thread``, kept and, after the COMMIT, handed to Microsoft."""

    def send(**more):
        payload = {"conversation_id": str(thread.id), "text": "El jueves a las 10.", "send_key": str(uuid.uuid4()), **more}
        with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
            out = run("email_inbox.message.send", payload, as_person(luis))
        return Message.objects.get(pk=out.id)

    return send


def test_a_reply_leaves_in_mime_and_microsoft_keeps_it_in_sent_items(fake_microsoft, reply):
    message = reply()

    [(sender, raw)] = fake_microsoft.sent
    sent = message_from_bytes(raw, policy=policy.default)
    assert (sender, sent["Message-ID"], sent["In-Reply-To"]) == (ADDRESS, f"<{message.message_id}>", "<m1@cliente.example>")
    assert sent["From"].addresses[0].addr_spec == ADDRESS
    assert (message.status, message.next_attempt_at, message.claimed_until) == ("sent", None, None)
    assert [request.url.path for request in fake_microsoft.graph_requests()] == ["/v1.0/me/sendMail"]
    assert len(events(names.MESSAGE_DELIVERED)) == 1


def test_a_reply_too_large_for_one_request_goes_as_a_draft_with_its_files(fake_microsoft, reply):
    photos = bytes(range(256)) * (4 * 1024 * 4)  # 4 MB
    files = [
        {"name": "fotos.zip", "content_type": "application/zip", "data": b64(photos)},
        {"name": "carta.pdf", "content_type": "application/pdf", "data": b64(b"%PDF fake")},
    ]

    message = reply(attachments=files)

    [(_sender, raw)] = fake_microsoft.sent
    sent = message_from_bytes(raw, policy=policy.default)
    assert sent["Message-ID"] == f"<{message.message_id}>"
    assert [(part.get_filename(), part.get_content()) for part in sent.iter_attachments()] == [
        ("fotos.zip", photos),
        ("carta.pdf", b"%PDF fake"),
    ]
    assert message.status == "sent"
    assert fake_microsoft.mailbox(ADDRESS).messages("drafts") == []


def test_an_email_whose_request_would_reach_3_mb_goes_as_a_draft_though_the_email_itself_is_smaller(
    fake_microsoft, reply
):
    photo = bytes(range(256)) * (1800 * 4)  # 1.8 MB: the email is about 2.5 MB, its request about 3.3 MB

    message = reply(attachments=[{"name": "foto.jpg", "content_type": "image/jpeg", "data": b64(photo)}])

    assert message.status == "sent"
    assert "/v1.0/me/sendMail" not in [request.url.path for request in fake_microsoft.graph_requests()]
    [(_sender, raw)] = fake_microsoft.sent
    assert [part.get_content() for part in message_from_bytes(raw, policy=policy.default).iter_attachments()] == [photo]


def test_an_email_microsoft_refuses_fails_with_its_reason(fake_microsoft, reply):
    said = "The user account which was used to submit this request does not have the right to send mail."
    fake_microsoft.answer_graph("sendMail", graph_error(403, "ErrorSendAsDenied", said))

    message = reply()

    assert (message.status, message.error_code, message.error_message) == ("failed", "email_inbox.refused", said)
    assert len(events(names.MESSAGE_FAILED)) == 1


def test_microsoft_silent_tries_the_same_email_again(fake_microsoft, reply):
    fake_microsoft.answer_graph("sendMail", graph_error(503, "ServiceUnavailable", "Try later."))

    message = reply()

    assert (message.status, message.error_code, message.error_message) == ("sending", "email_inbox.no_answer", "Try later.")
    assert message.next_attempt_at is not None
    assert fake_microsoft.sent == []


def test_a_grant_no_longer_valid_stops_the_account_and_the_email_says_why(fake_microsoft, citas, reply):
    fake_microsoft.expire_access_tokens()
    fake_microsoft.answer_token(token_error("invalid_grant", "AADSTS50173: The provided grant has expired."))

    message = reply()

    citas.refresh_from_db()
    assert (citas.status, citas.sync_due_at) == ("password_rejected", None)
    assert (message.status, message.error_code) == ("failed", "email_inbox.password_rejected")
    assert message.error_message == "AADSTS50173: The provided grant has expired."


def test_a_chats_message_has_no_copy_in_a_microsoft_inbox_and_keeps_its_files_in_the_hub(
    fake_microsoft, citas, django_capture_on_commit_callbacks
):
    payload = {
        "account_id": str(citas.id),
        "from_name": "Ana López",
        "from_address": "ana@cliente.example",
        "subject": "Cita para el jueves",
        "text": "¿Tenéis hueco el jueves?",
        "client_key": str(uuid.uuid4()),
        "attachments": [{"name": "foto.jpg", "content_type": "image/jpeg", "data": b64(b"jpeg")}],
    }
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        out = system("email_inbox.message.receive", payload)

    message = Message.objects.get(pk=out.message_id)
    assert (message.next_attempt_at, message.claimed_until) == (None, None)
    assert OutgoingFile.objects.filter(message=message).count() == 1
    assert fake_microsoft.graph_requests() == []


def test_erploras_own_application_refused_tries_the_email_again_and_leaves_the_account_as_it_was(
    fake_microsoft, citas, reply
):
    fake_microsoft.expire_access_tokens()
    fake_microsoft.answer_token(token_error("invalid_client", "AADSTS7000215: Invalid client secret provided."))

    message = reply()

    citas.refresh_from_db()
    assert (citas.status, citas.status_message, citas.unreachable_since, citas.failed_at) == ("connected", "", None, None)
    assert (message.status, message.error_code) == ("sending", "email_inbox.no_answer")
    assert message.error_message == "This Hub cannot reach Microsoft mailboxes right now."
    assert message.next_attempt_at is not None
