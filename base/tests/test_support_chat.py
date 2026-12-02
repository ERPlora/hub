"""The support chat as the hub's people use it: what they write, their conversation and its files.

erplora.com keeps every message and file (the hub has no copy): each call asks it through its ``/internal/support``
doors, signed v1 + v2, with the account of the session and the business it comes from. Only a session opened with the
erplora.com account has a conversation; a PIN on a shared till has nobody support could answer. Here erplora.com is
stood in for by ``respx`` at the addresses and with the answers of those doors.
"""

import base64
import json
import re

import httpx
import pytest
import respx

from base import registry, signing, support_chat
from base.schemas.support_chat import MAX_TEXT
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tests.account_sessions import ACCOUNT_ID, account, ana, bea_enters_with_her_pin
from base.tests.conftest import SECRET
from base.tests.routes import bound_routes

__all__ = ["account", "ana", "in_business_a"]

pytestmark = HUB_DB

SAAS = "http://localhost:8001"
SEND = "/internal/support/messages/send"
LIST = "/internal/support/messages/list"
READ = "/internal/support/messages/read"
FILE = "/internal/support/attachments/get"
BROWSER = "Mozilla/5.0 (iPad; CPU OS 18_0) ERPlora/1.4"
PHOTO_ID = "019c0000-0000-7000-8000-0000000000aa"
MESSAGE = {
    "id": "019c0000-0000-7000-8000-000000000001",
    "author": "customer",
    "author_name": "Ana",
    "text": "The printer stops",
    "created_at": "2026-12-02T10:00:00Z",
    "attachments": [{"id": PHOTO_ID, "name": "ticket.png", "content_type": "image/png", "size": 3}],
}
ANSWER = {
    **MESSAGE,
    "id": "019c0000-0000-7000-8000-000000000002",
    "author": "agent",
    "author_name": "Sam",
    "text": "Which printer is it?",
    "attachments": [],
}


@pytest.fixture(autouse=True)
def _support(settings):
    settings.SUPPORT_EMAIL = "support@example.com"


def b64(content: bytes) -> str:
    return base64.b64encode(content).decode()


def photo(content: bytes = b"png", **fields) -> dict:
    return {"name": "ticket.png", "content_type": "image/png", "data": b64(content), **fields}


def send(client, **body):
    payload = {"text": "The printer stops", "attachments": [], "page": "/sale/pos", **body}
    return client.post(
        "/api/support/messages/send",
        json.dumps(payload),
        content_type="application/json",
        HTTP_HOST=HOST,
        HTTP_USER_AGENT=BROWSER,
    )


def messages(client, **params):
    return client.get("/api/support/messages", params, HTTP_HOST=HOST)


def read(client):
    return client.post("/api/support/messages/read", "{}", content_type="application/json", HTTP_HOST=HOST)


def unread(client):
    return client.get("/api/support/unread", HTTP_HOST=HOST)


def attachment(client, file_id: str = PHOTO_ID):
    return client.get(f"/api/support/attachments/{file_id}", HTTP_HOST=HOST)


def error_of(response) -> dict:
    return response.json()["error"]


SUPPORT_CHAT_ROUTES = {
    ("POST", "/support/messages/send", "base.support.send"),
    ("GET", "/support/messages", "base.support.messages"),
    ("POST", "/support/messages/read", "base.support.read"),
    ("GET", "/support/unread", "base.support.unread"),
    # A file's own address, for the page to show it or link to it.
    ("GET", "/support/attachments/{id}", "base.support.attachment"),
}


def test_the_routes_are_the_chat_s_operations():
    from base.api import support

    assert bound_routes(support.router) == SUPPORT_CHAT_ROUTES


class TestSend:
    @respx.mock
    def test_it_reaches_erplora_com_with_who_writes_and_from_where_and_answers_the_message_kept(self, client, account):
        route = respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))

        response = send(client, text="  The printer stops\n", attachments=[photo()])

        assert response.status_code == 200, response.content
        assert response.json() == MESSAGE
        assert json.loads(route.calls.last.request.content) == {
            "account": ACCOUNT_ID,
            "hub": A.key,
            "hub_id": str(registry.hub_id(A.key)),
            "text": "The printer stops",
            "attachments": [photo()],
            "page": "/sale/pos",
            "browser": BROWSER,
        }

    @respx.mock
    def test_the_call_is_signed_v1_and_v2_with_the_shared_secret(self, client, account):
        route = respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))

        send(client)

        request = route.calls.last.request
        timestamp = int(request.headers[signing.TIMESTAMP_HEADER])
        assert request.headers["Content-Type"] == "application/json"
        assert request.headers[signing.SIGNATURE_HEADER] == signing.sign(request.content, timestamp, SECRET)
        assert request.headers[signing.SIGNATURE_V2_HEADER] == signing.sign_v2(
            "POST", SEND, request.content, timestamp, SECRET
        )

    @respx.mock
    def test_a_file_alone_is_a_message(self, client, account):
        route = respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json={**MESSAGE, "text": ""}))

        assert send(client, text="", attachments=[photo()]).status_code == 200
        assert json.loads(route.calls.last.request.content)["text"] == ""

    @respx.mock
    def test_a_message_weighs_more_than_any_other_body_of_the_api(self, client, account, settings):
        settings.DATA_UPLOAD_MAX_MEMORY_SIZE = 1024
        respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))

        assert send(client, attachments=[photo(b"x" * 4096)]).status_code == 200

    def test_five_files_that_weigh_the_most_allowed_fit_in_its_body(self):
        from base.api.support import MAX_SEND_BODY

        assert MAX_SEND_BODY > 4 * support_chat.MAX_FILES_BYTES / 3 + 6 * MAX_TEXT

    def test_a_body_past_the_limit_is_refused_before_it_is_read(self, client, account):
        from base.api.support import MAX_SEND_BODY

        response = client.post(
            "/api/support/messages/send",
            "{}",
            content_type="application/json",
            HTTP_HOST=HOST,
            CONTENT_LENGTH=str(MAX_SEND_BODY + 1),
        )

        assert response.status_code == 413

    @pytest.mark.parametrize(
        ("body", "field", "code"),
        [
            ({"text": " \n "}, "text", "base.support_message_empty"),
            ({"text": "x" * 10_001}, "text", "invalid_payload"),
            ({"attachments": [photo()] * 6}, "attachments", "invalid_payload"),
            ({"attachments": [photo(data="not base64!")]}, "attachments", "base.support_file_not_whole"),
        ],
    )
    @respx.mock
    def test_what_is_no_message_is_a_422_on_its_field_and_nothing_leaves(self, client, account, body, field, code):
        response = send(client, **body)

        assert response.status_code == 422
        assert error_of(response)["code"] == code
        assert field in error_of(response)["fields"]
        assert len(respx.calls) == 0

    @respx.mock
    def test_the_files_of_a_message_weigh_at_most_what_a_mailbox_takes(self, client, account, monkeypatch):
        route = respx.post(SAAS + SEND).mock(return_value=httpx.Response(200, json=MESSAGE))
        monkeypatch.setattr(support_chat, "MAX_FILES_BYTES", 10)

        assert send(client, attachments=[photo(b"12345"), photo(b"67890")]).status_code == 200
        response = send(client, attachments=[photo(b"12345"), photo(b"678901")])

        assert response.status_code == 422
        assert error_of(response)["code"] == "base.support_files_too_large"
        assert "attachments" in error_of(response)["fields"]
        assert route.call_count == 1


class TestMessages:
    @respx.mock
    def test_the_conversation_is_the_one_erplora_com_keeps(self, client, account):
        kept = {"messages": [MESSAGE, ANSWER], "has_more": True}
        route = respx.post(SAAS + LIST).mock(return_value=httpx.Response(200, json=kept))

        response = messages(client)

        assert (response.status_code, response.json()) == (200, kept)
        assert json.loads(route.calls.last.request.content) == {
            "account": ACCOUNT_ID,
            "hub": A.key,
            "hub_id": str(registry.hub_id(A.key)),
            "before": None,
        }

    @respx.mock
    def test_the_ones_before_a_message_are_asked_by_its_id(self, client, account):
        route = respx.post(SAAS + LIST).mock(return_value=httpx.Response(200, json={"messages": [], "has_more": False}))

        messages(client, before=MESSAGE["id"])

        assert json.loads(route.calls.last.request.content)["before"] == MESSAGE["id"]


class TestAttachment:
    def answering(self, content: bytes, content_type: str, name: str):
        headers = {"Content-Type": content_type, "Content-Disposition": f"attachment; filename*=UTF-8''{name}"}
        return respx.post(SAAS + FILE).mock(return_value=httpx.Response(200, content=content, headers=headers))

    @respx.mock
    def test_a_photo_shows_in_the_page_from_the_hub_s_own_address(self, client, account):
        route = self.answering(b"\x89PNG", "image/png", "tique%20ma%C3%B1ana.png")

        response = attachment(client)

        assert (response.status_code, response.content) == (200, b"\x89PNG")
        assert response["Content-Type"] == "image/png"
        assert response["Content-Disposition"] == "inline; filename*=utf-8''tique%20ma%C3%B1ana.png"
        assert response["X-Content-Type-Options"] == "nosniff"
        assert response["Cache-Control"] == "private, no-store"
        assert "sandbox" in response["Content-Security-Policy"]
        assert json.loads(route.calls.last.request.content)["attachment_id"] == PHOTO_ID

    @pytest.mark.parametrize("content_type", ["text/html", "image/svg+xml", "application/pdf", "application/javascript"])
    @respx.mock
    def test_anything_that_is_no_photo_or_video_is_only_downloaded(self, client, account, content_type):
        self.answering(b"<script>alert(1)</script>", content_type, "invoice.bin")

        response = attachment(client)

        assert response["Content-Type"] == "application/octet-stream"
        assert response["Content-Disposition"] == 'attachment; filename="invoice.bin"'
        assert response["X-Content-Type-Options"] == "nosniff"

    @pytest.mark.parametrize("content_type", sorted(support_chat.SHOWN_TYPES))
    @respx.mock
    def test_photos_and_videos_show_in_the_page(self, client, account, content_type):
        self.answering(b"x", f"{content_type}; charset=binary", "a")

        response = attachment(client)

        assert response["Content-Type"] == content_type
        assert response["Content-Disposition"].startswith("inline")

    @respx.mock
    def test_a_file_erplora_com_does_not_name_is_still_given(self, client, account):
        respx.post(SAAS + FILE).mock(return_value=httpx.Response(200, content=b"x", headers={"Content-Type": "image/png"}))

        assert attachment(client).status_code == 200

    @respx.mock
    def test_a_file_that_is_not_of_this_account_is_404(self, client, account):
        refused = {"error": {"code": "support.unknown_attachment", "message": "No such file."}}
        respx.post(SAAS + FILE).mock(return_value=httpx.Response(404, json=refused))

        response = attachment(client)

        assert (response.status_code, error_of(response)["code"]) == (404, "base.support_file_missing")


CALLS = {
    "send": (send, SEND, "base.support_message_not_sent"),
    "messages": (messages, LIST, "base.support_unavailable"),
    "read": (read, READ, "base.support_unavailable"),
    "attachment": (attachment, FILE, "base.support_unavailable"),
}


class TestRefused:
    @pytest.mark.parametrize("call", CALLS)
    @pytest.mark.parametrize(
        "answer",
        [
            {"side_effect": httpx.ConnectError("refused")},
            {"side_effect": httpx.ReadTimeout("timed out")},
            {"return_value": httpx.Response(500, html="<html>Server Error</html>")},
            {"return_value": httpx.Response(401, json={"error": {"code": "internal.unsigned", "message": "No."}})},
            {"return_value": httpx.Response(403, json={"error": {"code": "accounts.not_a_member", "message": "No."}})},
            {"return_value": httpx.Response(302, headers={"Location": "http://localhost:8001/login"})},
        ],
    )
    @respx.mock
    def test_erplora_com_out_of_reach_or_refusing_is_said_with_the_address_to_write_to(
        self, client, account, caplog, call, answer
    ):
        ask, door, code = CALLS[call]
        respx.post(SAAS + door).mock(**answer)

        response = ask(client)

        assert (response.status_code, error_of(response)["code"]) == (503, code)
        assert "support@example.com" in error_of(response)["message"]
        assert "base.support_chat_failed" in caplog.text

    @pytest.mark.parametrize("call", ["send", "messages"])
    @pytest.mark.parametrize("answer", [{"json": {"unexpected": True}}, {"text": "<html>"}, {"json": []}])
    @respx.mock
    def test_an_answer_out_of_contract_is_no_conversation(self, client, account, call, answer):
        ask, door, code = CALLS[call]
        respx.post(SAAS + door).mock(return_value=httpx.Response(200, **answer))

        response = ask(client)

        assert (response.status_code, error_of(response)["code"]) == (503, code)

    @respx.mock
    def test_erplora_com_s_limit_is_said_as_too_many_attempts(self, client, account):
        refused = {"error": {"code": "accounts.too_many_attempts", "message": "Too many attempts."}}
        respx.post(SAAS + SEND).mock(return_value=httpx.Response(429, json=refused))

        response = send(client)

        assert (response.status_code, error_of(response)["code"]) == (429, "base.too_many_attempts")

    def test_without_erplora_com_s_address_it_is_said_the_same(self, client, account, settings):
        settings.SAAS_INTERNAL_URL = ""

        assert error_of(send(client))["code"] == "base.support_message_not_sent"

    @respx.mock
    def test_what_they_write_is_never_logged(self, client, account, caplog):
        respx.post(SAAS + SEND).mock(side_effect=httpx.ConnectError("refused"))
        caplog.set_level("DEBUG")

        send(client, text="My card is 4242 4242 4242 4242")

        logged = re.sub(r"\S+\.py:\d+", "", caplog.text)
        assert "My card" not in logged and "4242" not in logged

    @respx.mock
    def test_the_messages_speak_spanish_to_a_spanish_person(self, client, account, settings):
        respx.post(SAAS + SEND).mock(side_effect=httpx.ConnectError("refused"))
        client.cookies[settings.LANGUAGE_COOKIE_NAME] = "es"

        assert error_of(send(client))["message"] == (
            "No hemos podido enviar tu mensaje. Escríbenos directamente a support@example.com."
        )


class TestOnlyWithTheAccount:
    @pytest.mark.parametrize("ask", [send, messages, read, unread, attachment])
    @respx.mock
    def test_a_pin_on_a_shared_till_has_no_conversation_and_nothing_leaves(self, client, ana, make_user, ask):
        bea_enters_with_her_pin(client, make_user)

        response = ask(client)

        assert (response.status_code, error_of(response)["code"]) == (403, "base.support_needs_account")
        assert len(respx.calls) == 0

    @pytest.mark.parametrize("ask", [send, messages, read, unread, attachment])
    def test_without_a_session_it_is_refused(self, client, saas, ask):
        assert ask(client).status_code in (401, 403)
