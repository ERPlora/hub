"""``POST /api/email_inbox/messages/send`` and ``/retry`` (EMAIL_INBOX-F12, F13): the screen's and the API's way to
send, with each refusal under its field or in the single envelope."""

import json
import uuid

import pytest

from apps.email_inbox.models import Message
from apps.email_inbox.schemas.sending import MAX_SEND_BODY

from .conftest import HOST, HUB_DB, A, make_account, make_conversation, make_message

pytestmark = HUB_DB

SEND = "/api/email_inbox/messages/send"
RETRY = "/api/email_inbox/messages/retry"


def post(client, path, data):
    return client.post(path, json.dumps(data), content_type="application/json", HTTP_HOST=HOST)


@pytest.fixture
def luis(make_user):
    return make_user("luis", host=A.key, role="hub_employee")


@pytest.fixture
def luis_client(client, luis):
    client.force_login(luis)
    return client


@pytest.fixture
def citas(luis):
    return make_account("citas@salon.example", people=(luis.person,))


def test_a_reply_is_201_and_kept_on_its_way(luis_client, citas):
    conversation = make_conversation(citas)
    make_message(conversation, from_address="ana@cliente.example", subject="Cita")

    sent = post(luis_client, SEND, {"conversation_id": str(conversation.id), "text": "Hola", "send_key": str(uuid.uuid4())})

    assert (sent.status_code, sent.json()["status"]) == (201, "queued")
    assert Message.objects.get(pk=sent.json()["id"]).subject == "Re: Cita"


def test_a_new_email_without_subject_is_a_422_on_its_field(luis_client, citas):
    refused = post(luis_client, SEND, {"account_id": str(citas.id), "to": ["ana@cliente.example"], "send_key": str(uuid.uuid4())})

    assert refused.status_code == 422
    assert refused.json()["error"]["fields"] == {"subject": "Write the subject."}


def test_an_account_out_of_reach_is_a_404(client, make_user, citas):
    client.force_login(make_user("eva", host=A.key, role="hub_employee"))

    refused = post(client, SEND, {"account_id": str(citas.id), "to": ["a@b.example"], "subject": "x", "send_key": str(uuid.uuid4())})

    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "email_inbox.no_access")


def test_retrying_one_that_left_is_a_409(luis_client, citas):
    conversation = make_conversation(citas)
    sent = make_message(conversation, "k@salon.example", direction="outbound", origin="hub", status="sent")

    refused = post(luis_client, RETRY, {"id": str(sent.id)})

    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "email_inbox.not_retryable")


def test_the_body_of_a_send_takes_its_files_and_no_more(luis_client, citas):
    big = post(luis_client, SEND, {"conversation_id": str(make_conversation(citas).id), "send_key": str(uuid.uuid4()),
                                   "attachments": [{"name": "x", "data": "A" * MAX_SEND_BODY}]})

    assert big.status_code == 413
