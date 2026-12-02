"""erplora.com's door of the support chat: ``POST /internal/support/message`` tells the business that support answered
one of its people.

Signed as the rest of ``/internal``, it runs ``base.support.receive`` as the system on the business the body names
(``hub``: its slug) and answers 200 ``{created}``. The same message told again is ``created: false``; an account with
nobody in that business is 404 ``support.unknown_person`` and a body out of contract 422, which erplora.com does not
send again; a business that does not open answers as its host does.
"""

import json

import pytest
from django.db import OperationalError
from live.models import OutboxEvent

from base.models import Hub, HubUser
from base.models.support_chat import SupportUnread
from base.tenancy import identity
from base.tenancy.context import use_hub
from base.tenancy.tests.business import A, B, HUB_DB
from base.tests.test_internal import SECRET, code, signed
from base.tests.test_session_revoke import acme

__all__ = ["acme"]

pytestmark = HUB_DB

DOOR = "/internal/support/message"
ANA = "019a2b3c-0000-7000-8000-000000000042"
FIRST = "019c0000-0000-7000-8000-000000000001"
SECOND = "019c0000-0000-7000-8000-000000000002"
RECEIVED = "base.support_message.received"


@pytest.fixture(autouse=True)
def secret(settings):
    settings.INTERNAL_SHARED_SECRET = SECRET
    settings.INTERNAL_SHARED_SECRET_PREVIOUS = ""


@pytest.fixture
def ana(acme):
    return person_of(acme, ANA)


def person_of(hub, account: str, **fields) -> HubUser:
    with use_hub(hub):
        return HubUser.objects.create(username=f"saas:{account}", account_id=account, **fields)


def told(message_id: str = FIRST, **fields) -> dict:
    return {
        "hub": A.key,
        "account": ANA,
        "message_id": message_id,
        "author_name": "Sam",
        "preview": "Try turning the printer off and on.",
        "created_at": "2026-12-02T10:00:00Z",
        **fields,
    }


def tell(client, body: dict, **kwargs):
    return signed(client, "post", DOOR, body, **kwargs)


def unread(hub, account: str = ANA) -> SupportUnread | None:
    with use_hub(hub):
        return SupportUnread.objects.filter(person__username=f"saas:{account}").first()


def events(hub) -> list[dict]:
    with use_hub(hub):
        return [event.payload for event in OutboxEvent.objects.filter(name=RECEIVED).order_by("id")]


def test_an_answer_of_support_is_counted_for_its_person_and_told_to_the_business(client, acme, ana):
    answer = tell(client, told())

    assert (answer.status_code, answer.json()) == (200, {"created": True})
    row = unread(acme)
    assert (row.count, str(row.last_message_id), row.author_name) == (1, FIRST, "Sam")
    assert row.preview == "Try turning the printer off and on."
    # Ids only: what support wrote is never in an event.
    assert events(acme) == [{"person": str(ana.id), "message": FIRST}]


def test_each_answer_adds_one_and_the_newest_is_the_one_told(client, acme, ana):
    tell(client, told(SECOND, created_at="2026-12-02T10:05:00Z", preview="Did it work?"))
    # One that could not be delivered at its time comes after a newer one.
    tell(client, told(FIRST, created_at="2026-12-02T10:00:00Z"))

    row = unread(acme)
    assert (row.count, str(row.last_message_id), row.preview) == (2, SECOND, "Did it work?")


def test_the_same_answer_told_again_is_not_counted_twice(client, acme, ana):
    tell(client, told(FIRST))
    tell(client, told(SECOND))

    again = tell(client, told(FIRST))

    assert (again.status_code, again.json()) == (200, {"created": False})
    assert unread(acme).count == 2
    assert len(events(acme)) == 2


def test_an_answer_already_read_and_told_again_stays_read(client, acme, ana):
    tell(client, told(FIRST))
    with use_hub(acme):
        SupportUnread.objects.update(count=0)

    assert tell(client, told(FIRST)).json() == {"created": False}
    assert unread(acme).count == 0


def test_what_support_wrote_is_kept_as_long_as_a_notice_shows(client, acme, ana):
    tell(client, told(preview="x" * 400, author_name="S" * 400))

    row = unread(acme)
    assert (len(row.preview), len(row.author_name)) == (140, 150)


def test_an_answer_of_a_file_alone_has_no_words(client, acme, ana):
    assert tell(client, told(preview="", author_name="")).status_code == 200
    assert (unread(acme).count, unread(acme).preview) == (1, "")


def test_each_person_has_their_own(client, acme, ana):
    bea = "019a2b3c-0000-7000-8000-000000000043"
    person_of(acme, bea)
    tell(client, told(FIRST))
    tell(client, told(SECOND, account=bea))

    assert (unread(acme).count, unread(acme, bea).count) == (1, 1)


def test_the_answer_reaches_only_the_business_it_names(client, acme, hub_b, ana):
    person_of(hub_b, ANA)

    tell(client, told(hub=B.key))

    assert unread(acme) is None and events(acme) == []
    assert unread(hub_b).count == 1


@pytest.mark.parametrize("gone", ["nobody", "left"])
def test_an_account_with_nobody_in_the_business_is_404_and_keeps_nothing(client, acme, gone):
    if gone == "left":
        person_of(acme, ANA, is_active=False)

    answer = tell(client, told())

    assert answer.status_code == 404 and code(answer) == "support.unknown_person"
    assert unread(acme) is None


@pytest.mark.parametrize(
    ("field", "value"),
    [("message_id", "not-an-id"), ("account", ""), ("created_at", "2026-12-02T10:00:00"), ("created_at", "yesterday")],
)
def test_a_body_out_of_contract_is_422_with_its_field(client, acme, ana, field, value):
    answer = tell(client, told(**{field: value}))

    assert answer.status_code == 422 and code(answer) == "internal.payload_invalid"
    assert field in answer.json()["error"]["fields"]
    assert unread(acme) is None


def test_the_door_is_signed_and_only_posted(client, acme, ana):
    raw = json.dumps(told()).encode()
    unsigned = client.post(DOOR, raw, content_type="application/json", HTTP_HOST="hubs.localhost")

    assert unsigned.status_code == 401 and code(unsigned) == "internal.unsigned"
    assert signed(client, "put", DOOR, told()).status_code == 405
    assert unread(acme) is None


@pytest.mark.parametrize(
    ("change", "status", "error"),
    [
        ({"status": "cancelled"}, 410, "base.hub_gone"),
        ({"status": "requested"}, 503, "base.hub_preparing"),
        ({"state": {"status": "suspended"}}, 402, "base.hub_suspended"),
    ],
)
def test_a_business_that_does_not_open_answers_as_its_host(client, acme, ana, change, status, error):
    Hub.objects.filter(id=acme.id).update(**change)

    answer = tell(client, told())

    assert answer.status_code == status and code(answer) == error


def test_a_database_out_of_reach_is_503_so_erplora_com_tries_again(client, acme, ana, monkeypatch, caplog):
    def failing(*args, **kwargs):
        raise OperationalError("connection refused")

    monkeypatch.setattr(identity, "_verified", set())
    monkeypatch.setattr(identity, "verify", failing)

    answer = tell(client, told())

    assert answer.status_code == 503 and code(answer) == "base.hub_unavailable"
    assert "base.hub_unreachable" in caplog.text
