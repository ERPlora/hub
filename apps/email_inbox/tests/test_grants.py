"""The grant of a Microsoft account (``services.grants``): a mailbox opened for the account reaches Graph with it, and
the grant Microsoft renews on the way is kept at once (``email_inbox.account.keep_grant``), but never over the one a
later sign-in left. Keeping it is the system's own: no person, route nor assistant does it."""

import json
import uuid

import pytest
from live.errors import PermissionDenied
from live.models import OutboxEvent
from live.operations import INTERNAL, get

from apps.email_inbox import credentials
from apps.email_inbox.models import Account, Conversation
from apps.email_inbox.services import grants
from apps.email_inbox.services.reading import read
from apps.email_inbox.tests.fake_microsoft import fake_microsoft
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A

from .conftest import HUB_DB, as_person, ctx_for, make_microsoft_account, run, system

#: The fixture this module takes from the fake Microsoft.
__all__ = ["fake_microsoft"]

pytestmark = HUB_DB

ADDRESS = "citas@salon.example"


def kept_grant(account: Account) -> str:
    account.refresh_from_db()
    return credentials.unseal(account.grant_token)


def test_a_renewed_grant_replaces_the_one_it_renews():
    account = make_microsoft_account("first")
    renewed = credentials.seal("renewed")

    out = system("email_inbox.account.keep_grant", {"account_id": str(account.id), "previous": account.grant_token, "grant": renewed})

    assert out.kept is True
    assert kept_grant(account) == "renewed"


def test_a_renewed_grant_never_replaces_the_one_a_later_sign_in_left():
    account = make_microsoft_account("signed in again")
    payload = {"account_id": str(account.id), "previous": credentials.seal("first"), "grant": credentials.seal("renewed")}

    out = system("email_inbox.account.keep_grant", payload)

    assert out.kept is False
    assert kept_grant(account) == "signed in again"


def test_keeping_a_grant_is_the_systems_own():
    account = make_microsoft_account("first")
    payload = {"account_id": str(account.id), "previous": account.grant_token, "grant": credentials.seal("renewed")}

    with pytest.raises(PermissionDenied):
        run("email_inbox.account.keep_grant", payload, ctx_for("hub_owner"))
    assert get("email_inbox.account.keep_grant").ai is INTERNAL
    assert set(get("email_inbox.account.keep_grant").output.model_fields) == {"kept"}


def test_a_mailbox_opened_for_an_account_keeps_each_grant_microsoft_renews(fake_microsoft):
    grant = fake_microsoft.grant(ADDRESS)
    account = make_microsoft_account(grant)

    with grants.mailbox_of(A, account) as mailbox:
        mailbox.probe()
        fake_microsoft.expire_access_tokens()
        mailbox.probe()
        first = kept_grant(account)
        fake_microsoft.expire_access_tokens()
        mailbox.probe()

    assert first != grant
    assert kept_grant(account) not in (grant, first)
    assert fake_microsoft.refreshes == 2


def test_a_reading_on_its_way_never_overwrites_the_grant_of_a_later_sign_in(fake_microsoft):
    account = make_microsoft_account(fake_microsoft.grant(ADDRESS))
    later = fake_microsoft.grant(ADDRESS)

    with grants.mailbox_of(A, account) as mailbox:
        Account.objects.filter(pk=account.pk).update(grant_token=credentials.seal(later))
        fake_microsoft.expire_access_tokens()
        mailbox.probe()

    assert kept_grant(account) == later


def test_the_mailbox_of_a_shared_account_is_reached_as_whoever_signed_in(fake_microsoft):
    fake_microsoft.mailbox(ADDRESS)
    account = make_microsoft_account(
        fake_microsoft.grant("ana@salon.example", access=(ADDRESS,)), signed_in_as="ana@salon.example"
    )

    with grants.mailbox_of(A, account) as mailbox:
        mailbox.probe()

    assert mailbox.path == f"users/{ADDRESS}"


def test_no_output_event_nor_outbox_row_carries_the_grant(fake_microsoft, make_user, django_capture_on_commit_callbacks):
    owner = make_user("marta", role="owner")
    fake_microsoft.expires_in = 60
    grant = fake_microsoft.grant(ADDRESS)
    account = make_microsoft_account(grant, people=(owner.person,), connected_by=owner.person)
    fake_microsoft.mailbox(ADDRESS).add("inbox", b"From: ana@cliente.example\r\nMessage-ID: <m1@cliente.example>\r\n\r\nHola")
    read(A, account.id)
    conversation = Conversation.objects.get()
    with django_capture_on_commit_callbacks(execute=True, using=current_alias()):
        run("email_inbox.message.send", {"conversation_id": str(conversation.id), "text": "Hola", "send_key": str(uuid.uuid4())}, as_person(owner, "hub_owner"))
    account.refresh_from_db()
    secrets = {grant, credentials.unseal(account.grant_token), account.grant_token}

    said = [
        run("email_inbox.account.list", {"settings": True}, as_person(owner, "hub_owner")).model_dump_json(),
        run("email_inbox.account.get", {"id": str(account.id)}, as_person(owner, "hub_owner")).model_dump_json(),
        run("email_inbox.account.senders", {}, as_person(owner, "hub_owner")).model_dump_json(),
        *(json.dumps(event.payload) for event in OutboxEvent.objects.all()),
    ]

    assert fake_microsoft.refreshes >= 1
    assert OutboxEvent.objects.exists()
    assert not [text for text in said for secret in secrets if secret in text]
    assert not [text for text in said if "grant" in text or "refresh-" in text or "access-" in text]
