"""What support answered and the person has not read yet: the bell, the device's notice and the live count.

erplora.com tells the business of each answer (``base.support.receive``, behind its door) and the business keeps one
row per person (``SupportUnread``) with how many are unread and the last of them. Reading the conversation empties it,
on erplora.com first and here after. Only a session opened with the person's account is told: the same person with a PIN
on a shared till cannot open the conversation.
"""

import json

import httpx
import pytest
import respx
from django.contrib.auth import get_user_model
from live.context import OperationContext, system_context
from live.errors import PermissionDenied
from live.live_registry import live_registry
from live.models import OutboxEvent
from live.operations import get

from base.models import HubUser, Membership
from base.models.support_chat import SupportUnread
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HOST, HUB_DB, A, B, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana
from base.tests.test_access_spa import a_device, enter_with_pin, with_pin
from base.tests.test_support_chat import READ, SAAS, read, unread

__all__ = ["account", "ana", "in_business_a"]

pytestmark = HUB_DB

BELL = "base.support_replies"
NOTICE = "base.support_reply"
RECEIVED = "base.support_message.received"
READ_EVENT = "base.support_message.read"
FIRST = "019c0000-0000-7000-8000-000000000001"
SECOND = "019c0000-0000-7000-8000-000000000002"


def answered(message_id: str = FIRST, scope=A, **fields):
    """Support answered Ana: what erplora.com's door runs."""
    op = get("base.support.receive")
    data = {
        "account": ACCOUNT_ID,
        "message_id": message_id,
        "author_name": "Sam",
        "preview": "Which printer is it?",
        "created_at": "2026-12-02T10:00:00Z",
        **fields,
    }
    return op(system_context(scope), op.input.model_validate(data))


def counters(client, **kwargs) -> dict:
    response = client.get("/api/home/bell", HTTP_HOST=HOST, **kwargs)
    return {row["key"]: row for row in response.json()["counters"]}


def notices(client) -> dict:
    return client.get("/api/home/notices", HTTP_HOST=HOST).json()


def read_on_erplora_com():
    return respx.post(SAAS + READ).mock(return_value=httpx.Response(200, json={}))


def ana_enters_with_her_pin(client) -> None:
    a_device(client)
    enter_with_pin(client, with_pin(get_user_model().objects.get(username=f"saas:{ACCOUNT_ID}"), "4826"), "4826")


class TestTheCount:
    def test_nothing_to_read_is_zero(self, client, account):
        assert unread(client).json() == {"count": 0, "last_message_id": None, "last_message_at": None}

    def test_it_says_how_many_and_the_last_one_so_the_open_conversation_is_read_again(self, client, account):
        answered(FIRST)
        answered(SECOND, created_at="2026-12-02T10:05:00Z")

        assert unread(client).json() == {
            "count": 2,
            "last_message_id": SECOND,
            "last_message_at": "2026-12-02T10:05:00Z",
        }

    def test_it_is_live_with_the_bell_and_the_notices(self):
        for event in (RECEIVED, READ_EVENT):
            affected = live_registry.affected([event])
            assert {"base.support.unread", "base.bell.counters", "base.notice.list"} <= affected


class TestReading:
    @respx.mock
    def test_it_is_told_to_erplora_com_and_the_count_empties_with_what_support_wrote(self, client, account):
        route = read_on_erplora_com()
        answered(FIRST)

        response = read(client)

        assert (response.status_code, response.json()["count"]) == (200, 0)
        sent = json.loads(route.calls.last.request.content)
        assert (sent["account"], sent["hub"]) == (ACCOUNT_ID, A.key)
        row = SupportUnread.objects.get()
        assert (row.count, row.author_name, row.preview) == (0, "", "")
        person = HubUser.objects.get(username=f"saas:{ACCOUNT_ID}")
        assert [event.payload for event in OutboxEvent.objects.filter(name=READ_EVENT)] == [{"person": str(person.id)}]

    @respx.mock
    def test_with_nothing_unread_here_erplora_com_is_told_all_the_same(self, client, account):
        # An answer read on another business or never told to this one still counts on erplora.com.
        route = read_on_erplora_com()

        assert read(client).json()["count"] == 0
        assert route.called
        assert not OutboxEvent.objects.filter(name=READ_EVENT).exists()

    @respx.mock
    def test_erplora_com_out_of_reach_leaves_it_unread_here_too(self, client, account):
        respx.post(SAAS + READ).mock(side_effect=httpx.ConnectError("refused"))
        answered(FIRST)

        assert read(client).status_code == 503
        assert unread(client).json()["count"] == 1

    @respx.mock
    def test_it_empties_only_this_person_s_in_this_business(self, client, account, hub_b):
        read_on_erplora_com()
        answered(FIRST)
        HubUser.objects.create(username="saas:2")
        answered(FIRST, account="2")
        with use_hub(hub_b):
            HubUser.objects.create(username=f"saas:{ACCOUNT_ID}")
            answered(FIRST, scope=B)

        read(client)

        assert dict(SupportUnread.objects.values_list("person__username", "count")) == {
            f"saas:{ACCOUNT_ID}": 0,
            "saas:2": 1,
        }
        with use_hub(hub_b):
            assert SupportUnread.objects.get().count == 1


class TestTheBell:
    def test_it_says_support_answered_and_leads_to_the_conversation(self, client, account):
        answered(FIRST)

        row = counters(client)[BELL]

        assert (row["count"], row["route"], row["severity"]) == (1, "/support", "info")
        assert row["title"] == "1 new answer from support"

    def test_it_speaks_the_person_s_language(self, client, account, settings):
        answered(FIRST)
        answered(SECOND)
        client.cookies[settings.LANGUAGE_COOKIE_NAME] = "es"

        row = counters(client)[BELL]

        assert row["title"] == "2 respuestas nuevas de soporte"
        assert row["action_label"] == "Leer la respuesta"

    @respx.mock
    def test_once_read_it_is_gone(self, client, account):
        read_on_erplora_com()
        answered(FIRST)
        read(client)

        assert BELL not in counters(client)

    def test_the_same_person_with_a_pin_on_a_till_is_not_told(self, client, ana, make_user):
        HubUser.objects.get_or_create(username=f"saas:{ACCOUNT_ID}")
        ana_enters_with_her_pin(client)
        answered(FIRST)

        assert BELL not in counters(client)
        assert NOTICE not in notices(client)["sources"]
        assert notices(client)["notices"] == []

    def test_a_colleague_is_not_told(self, client, account, make_user):
        make_user("saas:2", host=A.key, role=Membership.Role.OWNER)
        HubUser.objects.create(username="saas:2")
        answered(FIRST, account="2")

        assert BELL not in counters(client)


class TestTheDeviceNotice:
    def test_it_says_who_answered_and_what_and_opens_the_conversation(self, client, account):
        answered(FIRST)

        told = notices(client)

        assert NOTICE in told["sources"]
        assert [row for row in told["notices"] if row["key"] == NOTICE] == [
            {
                "key": NOTICE,
                "app": "base",
                "id": FIRST,
                "at": "2026-12-02T10:00:00+00:00",
                "title": "Support · Sam",
                "body": "Which printer is it?",
                "route": "/support",
            }
        ]

    def test_a_file_alone_without_a_name_still_says_support_answered(self, client, account, settings):
        answered(FIRST, author_name="", preview="")
        client.cookies[settings.LANGUAGE_COOKIE_NAME] = "es"

        [row] = [row for row in notices(client)["notices"] if row["key"] == NOTICE]

        assert (row["title"], row["body"]) == ("Soporte te ha respondido", "")

    def test_with_nothing_unread_the_device_still_knows_it_will_be_told(self, client, account):
        told = notices(client)

        assert NOTICE in told["sources"]
        assert told["notices"] == []


class TestTheRow:
    def test_a_person_has_one_and_it_goes_with_them(self, ana):
        person = HubUser.objects.create(username="saas:9")
        SupportUnread.objects.create(person=person)
        person.delete()

        assert not SupportUnread.objects.exists()

    def test_it_remembers_only_the_last_answers_it_was_told(self, ana):
        from base.services.support_chat import REMEMBERED

        HubUser.objects.create(username=f"saas:{ACCOUNT_ID}")
        for number in range(REMEMBERED + 3):
            answered(f"019c0000-0000-7000-8000-{number:012d}")

        row = SupportUnread.objects.get()
        assert (row.count, len(row.told_ids)) == (REMEMBERED + 3, REMEMBERED)
        assert row.told_ids[-1] == f"019c0000-0000-7000-8000-{REMEMBERED + 2:012d}"

    def test_only_the_platform_says_support_answered(self, account):
        op = get("base.support.receive")
        data = op.input.model_validate({"account": ACCOUNT_ID, "message_id": FIRST, "created_at": "2026-12-02T10:00:00Z"})

        with pytest.raises(PermissionDenied):
            op(OperationContext(scope=A, actor=account, permissions=frozenset({"base.*"})), data)

        assert not SupportUnread.objects.exists()
