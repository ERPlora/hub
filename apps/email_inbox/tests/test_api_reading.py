"""The reading's routes over HTTP: opening the inbox brings the reading of one's accounts forward, and a file of an email
is opened by its conversation and its id; a conversation out of reach answers 404 as if it did not exist."""

import base64
import datetime as dt
import uuid

import pytest
from django.utils import timezone

from apps.email_inbox.models import Account, OutgoingFile
from apps.flow.tests.test_api import post
from base.tenancy.tests.business import A

from .conftest import HUB_DB, HUB_DB_COMMITTED, make_account, make_conversation, make_message


@pytest.fixture
def luis(make_user):
    return make_user("luis", host=A.key, role="hub_employee")


@pytest.fixture
def luis_client(client, luis):
    client.force_login(luis)
    return client


@HUB_DB
def test_opening_the_inbox_over_http_reads_ones_accounts_now(luis, luis_client):
    account = make_account(people=(luis.person,), sync_due_at=timezone.now() + dt.timedelta(minutes=4))

    answer = post(luis_client, "/email_inbox/accounts/refresh", {})

    assert (answer.status_code, answer.json()) == (200, {"accounts": 1})
    assert Account.objects.get(pk=account.pk).sync_due_at <= timezone.now()


@HUB_DB_COMMITTED  # the file is read apart, in a thread of its own (base.outbound.apart)
def test_a_file_is_opened_over_http_and_one_out_of_reach_is_a_404(luis, luis_client):
    mine = make_account(people=(luis.person,))
    file_id = uuid.uuid7()
    message = make_message(
        make_conversation(mine),
        "hub1@salon.example",
        direction="outbound",
        origin="hub",
        status="queued",
        attachments=[{"id": str(file_id), "name": "carta.pdf", "content_type": "application/pdf", "size": 3,
                      "content_id": "", "part": ""}],
    )
    OutgoingFile.objects.create(
        id=file_id, account=mine, message=message, name="carta.pdf", content_type="application/pdf", size=3,
        content=b"PDF",
    )
    other = make_conversation(make_account("info@salon.example"))

    opened = post(
        luis_client, "/email_inbox/attachments/fetch", {"conversation_id": str(message.conversation_id),
                                                        "attachment_id": str(file_id)}
    )
    hidden = post(
        luis_client, "/email_inbox/attachments/fetch", {"conversation_id": str(other.id), "attachment_id": str(file_id)}
    )

    assert opened.status_code == 200
    assert (opened.json()["filename"], base64.b64decode(opened.json()["content_base64"])) == ("carta.pdf", b"PDF")
    assert (hidden.status_code, hidden.json()["error"]["code"]) == (404, "email_inbox.no_access")
