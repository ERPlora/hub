"""The other side's address reaches only whoever sees the customers' contact details (``base.view_customer_contact``,
BASE-F119). Anyone else still works the inbox (reads, answers, assigns, changes the status) by the contact's name,
without the address, on every door (the API, the assistant, the live list); whoever wrote without a name is called by
their address masked as Google accounts mask it («a•••@gmail.com»); looking for a conversation by an address is
refused as an action they may not do.

No basic role lacks the permission today: these tests take the employee's role without it, as a role the business
makes may be. Every caller is a person signed in to business A."""

import base64
import datetime as dt
import json

import pytest
from django.apps import apps
from django.test import RequestFactory
from live.assistant.running import run_tool
from live.executor import Stream, Subscription
from live.operations import get as operation

from apps.email_inbox.models import Conversation
from apps.flow.tests.test_api import get, post
from base.operations import HubContextBuilder
from base.sensitive import VIEW_CUSTOMER_CONTACT
from base.tests.live_frames import live_frame

from .conftest import HOST, HUB_DB, NOW, make_account, make_conversation, make_message

pytestmark = HUB_DB

ANA = "ana@cliente.example"
NAMELESS = "zoe.ruiz@gmail.com"
MASKED = "z•••@gmail.com"
LIST = "/email_inbox/conversations"
DETAIL = "/email_inbox/conversations/detail"


@pytest.fixture
def staff(make_user):
    """Eva (employee) and Olga (owner), both with access to citas@."""
    eva = make_user("eva", first_name="Eva", role="hub_employee")
    olga = make_user("olga", first_name="Olga", role="hub_owner")
    citas = make_account("citas@salon.example", people=(eva.person, olga.person))
    ana = make_conversation(citas, ANA, contact_name="Ana", last_message_at=NOW)
    nameless = make_conversation(citas, NAMELESS, last_message_at=NOW)
    make_message(nameless, "z1@gmail.com", from_address=NAMELESS, text="Hola, ¿precio del tinte?")
    return {"eva": eva, "olga": olga, "ana": ana, "nameless": nameless}


@pytest.fixture
def lacking(monkeypatch):
    """The employee's role without «View customer contact details»."""
    roles = apps.get_app_config("base").role_permissions
    monkeypatch.setitem(roles, "hub_employee", [name for name in roles["hub_employee"] if name != VIEW_CUSTOMER_CONTACT])


def told(rows: list[dict]) -> set[tuple]:
    return {(row["display_name"], row["contact_address"]) for row in rows}


def context_of(user):
    """The context a request of ``user`` to business A gets, as every door builds it."""
    request = RequestFactory().get("/api/live", HTTP_HOST=HOST)
    request.user, request.LANGUAGE_CODE = user, "en"
    return HubContextBuilder().from_request(request)


# ── What comes out ────────────────────────────────────────────────────────────────────────────────────────────────────


def test_whoever_sees_the_contact_gets_the_address(staff, client):
    client.force_login(staff["eva"])
    assert told(get(client, LIST).json()["rows"]) == {("Ana", ANA), (NAMELESS, NAMELESS)}
    thread = get(client, "/email_inbox/messages", id=str(staff["nameless"].id)).json()["rows"]
    assert [(row["from_name"], row["from_address"]) for row in thread] == [(NAMELESS, NAMELESS)]


def test_without_it_the_inbox_names_them_without_the_address(staff, lacking, client):
    client.force_login(staff["eva"])
    assert told(get(client, LIST).json()["rows"]) == {("Ana", None), (MASKED, None)}
    detail = get(client, DETAIL, id=str(staff["nameless"].id)).json()
    assert (detail["display_name"], detail["contact_address"]) == (MASKED, None)
    thread = get(client, "/email_inbox/messages", id=str(staff["nameless"].id)).json()["rows"]
    assert [(row["from_name"], row["from_address"], row["to"], row["cc"], row["bcc"], row["reply_to"]) for row in thread] == [
        (MASKED, None, None, None, None, None)
    ]


def test_without_it_a_draft_and_where_a_reply_goes_come_without_their_addresses(staff, lacking, client):
    olga_draft = {"send_key": "018f0000-0000-7000-8000-0000000000d1", "version": 0, "text": "Sí"}
    client.force_login(staff["olga"])
    kept = post(client, "/email_inbox/drafts/save", {
        **olga_draft, "conversation_id": str(staff["ana"].id), "to": [{"address": ANA}], "bcc": [{"address": NAMELESS}],
    })
    assert (kept.json()["to"], kept.json()["bcc"]) == ([{"address": ANA, "name": ""}], [{"address": NAMELESS, "name": ""}])
    client.force_login(staff["eva"])
    seen = get(client, "/email_inbox/drafts/conversation", conversation_id=str(staff["ana"].id)).json()
    assert (seen["reply_to"], seen["draft"]["to"], seen["draft"]["cc"], seen["draft"]["bcc"]) == (None, None, None, None)
    listed = post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d2",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
    })
    assert listed.json()["to"] is None
    assert get(client, "/email_inbox/drafts").json()["rows"][0]["to"] is None


def test_without_it_a_save_that_does_not_say_its_addresses_keeps_them(staff, lacking, client):
    client.force_login(staff["eva"])
    first = post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d3",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
        "cc": [{"address": ANA}],
        "bcc": [{"address": ANA}],
    }).json()
    post(client, "/email_inbox/drafts/save", {
        "send_key": first["send_key"], "version": 1, "conversation_id": str(staff["nameless"].id), "to": None, "cc": None,
        "bcc": None, "text": "Hola",
    })
    draft = staff["nameless"].drafts.get()
    assert (draft.to, draft.cc, draft.text) == ([{"address": NAMELESS, "name": ""}], [{"address": ANA, "name": ""}], "Hola")
    assert draft.bcc == [{"address": ANA, "name": ""}]


def test_without_it_an_address_that_is_not_one_is_named_masked(staff, lacking, client):
    client.force_login(staff["eva"])
    saved = post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d6",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
        "bcc": [{"address": "owner@@example"}],
        "text": "Hola",
    }).json()

    refused = post(client, "/email_inbox/drafts/send", {"id": saved["id"], "version": saved["version"]})

    assert refused.status_code == 422
    assert refused.json()["error"]["fields"] == {"bcc.0": '"o•••@@example" is not a valid email address.'}


def test_without_it_drafts_are_not_searched_by_their_addresses(staff, lacking, client):
    client.force_login(staff["eva"])
    post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d4",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
    })
    assert get(client, "/email_inbox/drafts", search="@gmail.com").status_code == 403
    assert get(client, "/email_inbox/drafts", search="zoe.ruiz").json()["rows"] == []
    client.force_login(staff["olga"])
    assert get(client, "/email_inbox/drafts", search="zoe.ruiz").json()["rows"] == []


def test_with_it_a_draft_is_found_by_its_addresses(staff, client):
    client.force_login(staff["eva"])
    post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d5",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
    })
    rows = get(client, "/email_inbox/drafts", search="zoe.ruiz").json()["rows"]
    assert [row["to"] for row in rows] == [[{"address": NAMELESS, "name": ""}]]


def test_without_it_the_inbox_is_still_read_and_worked(staff, lacking, client):
    client.force_login(staff["eva"])
    conversation = str(staff["nameless"].id)
    assert post(client, "/email_inbox/conversations/read", {"id": conversation}).json()["unread_count"] == 0
    assert post(client, "/email_inbox/conversations/assign", {"id": conversation, "assignee": "me"}).json()[
        "assigned_to_name"
    ] == "Eva"
    assert post(client, "/email_inbox/conversations/status", {"id": conversation, "status": "closed"}).json()[
        "status"
    ] == "closed"
    assert post(client, "/email_inbox/notes", {"id": conversation, "text": "Llamar"}).status_code == 201


def test_the_assistant_gives_the_conversation_without_the_address_to_whoever_lacks_it(staff, monkeypatch):
    def answer() -> tuple:
        args = json.dumps({"id": str(staff["nameless"].id)})
        outcome = run_tool(context_of(staff["eva"]), operation("email_inbox.conversation.detail"), args)
        assert outcome.outcome == "ok", outcome.content
        detail = json.loads(outcome.content)
        return detail["display_name"], detail["contact_address"]

    assert answer() == (NAMELESS, NAMELESS)
    monkeypatch.setitem(
        apps.get_app_config("base").role_permissions,
        "hub_employee",
        [name for name in apps.get_app_config("base").role_permissions["hub_employee"] if name != VIEW_CUSTOMER_CONTACT],
    )
    assert answer() == (MASKED, None)


def test_the_live_list_answers_without_the_address_to_whoever_lacks_it(staff, lacking):
    op = operation("email_inbox.conversation.list")
    sub = Subscription(id="inbox", op=op, params=op.input.model_validate({}))
    frame = live_frame(Stream(context_of(staff["eva"])), sub)
    assert told(json.loads(frame.split("data: ", 1)[1])["data"]["rows"]) == {("Ana", None), (MASKED, None)}


# ── Looking for one by its address ────────────────────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize("said", ["zoe.ruiz@gmail.com", "@gmail"])
def test_searching_by_an_address_is_refused_without_it(staff, lacking, client, said):
    client.force_login(staff["olga"])
    assert told(get(client, LIST, search=said).json()["rows"]) == {(NAMELESS, NAMELESS)}
    client.force_login(staff["eva"])
    refused = get(client, LIST, search=said)
    assert (refused.status_code, refused.json()["error"]["code"]) == (403, "permission_denied")
    assert told(get(client, LIST, search="ana").json()["rows"]) == {("Ana", None)}
    assert told(get(client, LIST, search="tinte").json()["rows"]) == {(MASKED, None)}


def test_naming_a_conversation_by_its_address_is_refused_without_it(staff, lacking, client):
    client.force_login(staff["eva"])
    payload = {"conversation": ANA, "status": "pending"}
    refused = post(client, "/email_inbox/conversations/status", payload)
    assert (refused.status_code, refused.json()["error"]["code"]) == (403, "permission_denied")
    assert Conversation.objects.get(pk=staff["ana"].pk).status == "open"
    client.force_login(staff["olga"])
    assert post(client, "/email_inbox/conversations/status", payload).json()["status"] == "pending"


def test_nobody_sorts_the_inbox_by_the_address(staff, client):
    client.force_login(staff["olga"])
    assert get(client, LIST, order="contact_address").status_code == 422


def test_a_card_made_from_a_nameless_conversation_takes_the_address_as_its_name_only_from_whoever_sees_it(
    staff, lacking, client
):
    client.force_login(staff["eva"])
    made = post(client, "/email_inbox/conversations/customer", {"id": str(staff["nameless"].id), "create": True}).json()
    assert (made["display_name"], made["customer_name"], made["contact_address"]) == (MASKED, MASKED, None)


def test_without_it_scheduled_emails_and_their_download_come_without_their_addresses(staff, lacking, client):
    client.force_login(staff["eva"])
    draft = post(client, "/email_inbox/drafts/save", {
        "send_key": "018f0000-0000-7000-8000-0000000000d5",
        "version": 0,
        "conversation_id": str(staff["nameless"].id),
        "to": [{"address": NAMELESS}],
        "text": "Sí",
    }).json()
    at = (NOW + dt.timedelta(days=400)).isoformat()
    scheduled = post(client, "/email_inbox/drafts/schedule", {"id": draft["id"], "version": draft["version"], "send_at": at})
    assert (scheduled.status_code, scheduled.json()["to"]) == (200, None)
    [row] = get(client, "/email_inbox/drafts", scheduled="true").json()["rows"]
    assert (row["to"], row["recipients"]) == (None, MASKED)
    seen = get(client, "/email_inbox/drafts/conversation", conversation_id=str(staff["nameless"].id)).json()
    assert seen["scheduled"][0]["to"] is None
    columns = [{"key": "recipients", "label": "To"}, {"key": "subject", "label": "Subject"}]
    asked = {
        "operation": "email_inbox.draft.list",
        "params": json.dumps({"scheduled": True}),
        "format": "csv",
        "title": "Scheduled",
        "columns": json.dumps(columns),
    }
    file = get(client, "/lists/export", **asked).json()
    written = base64.b64decode(file["content_base64"]).decode("utf-8-sig")
    assert MASKED in written and NAMELESS not in written
