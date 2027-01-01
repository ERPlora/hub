"""The MCP door of a business (``/api/mcp``): the AI program of a client works on it with one of its API keys.

It comes off; whoever runs the business turns it on in Settings › General. It offers the published operations the key
may use, but what is never left to a model, and a call goes through the operation's own route of the API: the same key,
pace, app, permissions, answer and errors.
"""

import json

import pytest
from django.test import Client
from live.models import OutboxEvent
from live.operations import registry
from mcp.types.version import LATEST_MODERN_VERSION

from apps.task.models import Task
from base import activation, entitlement
from base.mcp_tools import tools
from base.models import Membership
from base.models.api_keys import ApiKey
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from config.mcp_never import NEVER

__all__ = ["in_business_a"]

pytestmark = HUB_DB

ACCEPT = "application/json, text/event-stream"


def post(client, path, body=None, **headers):
    return client.post(f"/api{path}", json.dumps(body or {}), content_type="application/json", HTTP_HOST=HOST, **headers)


@pytest.fixture
def olga(make_user, client):
    user = make_user("saas:1", host=A.key, role=Membership.Role.OWNER, first_name="Olga")
    client.force_login(user)
    return user


@pytest.fixture
def turned_on(client, olga):
    response = post(client, "/api-docs/settings/update", {"mcp_enabled": True})
    assert response.status_code == 200, response.content


def new_key(client, scopes=None, **fields) -> str:
    every = {"*": ["read", "create", "update", "delete"]}
    response = post(client, "/keys", {"name": "Mi IA", "scopes": scopes or every, **fields})
    assert response.status_code == 200, response.content
    return response.json()["token"]


def send(token, method, params=None, **headers):
    """One JSON-RPC message, from a client that has no session of ours."""
    message = {"jsonrpc": "2.0", "id": 1, "method": method, "params": params or {}}
    sent = {"HTTP_ACCEPT": ACCEPT, **headers}
    if token:
        sent["HTTP_AUTHORIZATION"] = f"Bearer {token}"
    return Client(enforce_csrf_checks=True).post(
        "/api/mcp", json.dumps(message), content_type="application/json", HTTP_HOST=HOST, **sent
    )


def result(response) -> dict:
    assert response.status_code == 200, response.content
    return response.json()["result"]


def offered(token) -> set[str]:
    names, cursor = set(), None
    while True:
        answer = result(send(token, "tools/list", {"cursor": cursor} if cursor else {}))
        names |= {tool["name"] for tool in answer["tools"]}
        cursor = answer.get("nextCursor")
        if not cursor:
            return names


def called(token, name, arguments=None) -> tuple[bool, dict]:
    answer = result(send(token, "tools/call", {"name": name, "arguments": arguments or {}}))
    return answer.get("isError", False), json.loads(answer["content"][0]["text"])


class TestTheDoor:
    def test_without_a_key_that_works_it_answers_401_with_the_usual_envelope(self, client, turned_on):
        for token in (None, "erpk_live_nobody", "otra-cosa"):
            refused = send(token, "tools/list")
            assert refused.status_code == 401
            assert refused.json()["error"]["code"] == "unauthorized"
            assert refused["WWW-Authenticate"] == "Bearer"

    def test_a_session_does_not_open_it(self, client, turned_on):
        assert post(client, "/mcp", {"jsonrpc": "2.0", "id": 1, "method": "tools/list"}).status_code == 401

    def test_it_comes_off_and_says_so_to_a_key_that_works(self, client, olga):
        refused = send(new_key(client), "tools/list")
        assert refused.status_code == 403
        assert refused.json()["error"]["code"] == "base.mcp_off"

    def test_a_revoked_key_no_longer_opens_it(self, client, turned_on):
        token = new_key(client)
        assert send(token, "ping").status_code == 200
        post(client, "/keys/revoke", {"id": str(ApiKey.objects.get().id)})
        assert send(token, "ping").status_code == 401

    def test_a_page_of_another_site_does_not_get_in(self, client, turned_on):
        token = new_key(client)
        assert send(token, "ping", HTTP_ORIGIN="https://otra.example").status_code == 403
        assert send(token, "ping", HTTP_ORIGIN=f"http://{HOST}").status_code == 200

    def test_it_keeps_no_stream_open(self, client, turned_on):
        token = new_key(client)
        answer = Client().get("/api/mcp", HTTP_HOST=HOST, HTTP_AUTHORIZATION=f"Bearer {token}", HTTP_ACCEPT=ACCEPT)
        assert answer.status_code == 405

    def test_it_introduces_itself(self, client, turned_on):
        params = {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "x", "version": "1"}}
        answer = result(send(new_key(client), "initialize", params))
        assert answer["serverInfo"]["name"] == "ERPlora"
        assert "tools" in answer["capabilities"]

    def test_a_client_of_the_protocol_without_a_handshake_is_served_too(self, client, turned_on):
        meta = {
            "io.modelcontextprotocol/protocolVersion": LATEST_MODERN_VERSION,
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": {"name": "x", "version": "1"},
        }
        headers = {"HTTP_MCP_PROTOCOL_VERSION": LATEST_MODERN_VERSION, "HTTP_MCP_METHOD": "tools/call"}
        params = {"_meta": meta, "name": "task-task-list", "arguments": {}}
        answer = result(send(new_key(client), "tools/call", params, HTTP_MCP_NAME="task-task-list", **headers))
        assert "rows" in json.loads(answer["content"][0]["text"])


class TestWhatItOffers:
    def test_what_is_never_left_to_a_model_is_not_offered_and_does_not_run(self, client, turned_on):
        token = new_key(client)
        never = {name for name, route in tools().items() if route.operation in NEVER}
        assert "sale-sale-complete" in never
        assert offered(token) == set(tools()) - never
        answer = send(token, "tools/call", {"name": "sale-sale-complete", "arguments": {}}).json()
        assert answer["error"]["message"] == "Unknown tool: sale-sale-complete"

    def test_only_what_the_key_may_do(self, client, turned_on):
        names = offered(new_key(client, {"task": ["read"]}))
        assert names
        assert {registry[tools()[name].operation].app_label for name in names} == {"task"}
        assert {registry[tools()[name].operation].kind for name in names} == {"query"}

    def test_only_what_who_made_the_key_may_do_today(self, client, turned_on, olga):
        token = new_key(client)
        assert "task-task-list" in offered(token) and "inventory-category-delete" in offered(token)
        Membership.objects.filter(user=olga).update(role=Membership.Role.EMPLOYEE)
        names = offered(token)
        assert names and "inventory-category-delete" not in names

    def test_not_an_app_that_is_off_or_out_of_the_plan(self, client, turned_on, monkeypatch):
        token = new_key(client)
        monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"task"}))
        monkeypatch.setattr(entitlement, "blocked_apps", lambda scope: frozenset({"inventory"}))
        assert not any(name.startswith(("task-", "inventory-")) for name in offered(token))


class TestCallingATool:
    def test_it_answers_what_the_route_answers(self, client, turned_on):
        token = new_key(client)
        Task.objects.create(number="T-1", title="Comprar café")
        Task.objects.create(number="T-2", title="Limpiar la terraza")
        failed, answer = called(token, "task-task-list", {"title": "café", "limit": 5})
        assert not failed
        route = client.get(
            "/api/task/tasks", {"title": "café", "limit": 5}, HTTP_HOST=HOST, HTTP_AUTHORIZATION=f"Bearer {token}"
        )
        assert answer == route.json()
        assert [task["title"] for task in answer["rows"]] == ["Comprar café"]

    def test_a_write_is_signed_by_the_key_and_counts_as_its_use(self, client, turned_on):
        token = new_key(client)
        failed, answer = called(token, "task-task-create", {"title": "Pedir hielo"})
        assert not failed, answer
        assert Task.objects.get().title == "Pedir hielo"
        assert OutboxEvent.objects.get(name="task.task.created").payload
        assert ApiKey.objects.get().last_used_at is not None

    def test_what_the_api_refuses_is_an_error_of_the_tool_with_its_envelope(self, client, turned_on):
        failed, answer = called(new_key(client), "task-task-create", {})
        assert failed
        assert answer["error"]["code"] == "invalid_payload" and "title" in answer["error"]["fields"]

    def test_the_api_decides_what_the_key_may_do(self, client, turned_on):
        failed, answer = called(new_key(client, {"task": ["read"]}), "task-task-create", {"title": "No"})
        assert failed and answer["error"]["code"] == "base.api_key_scope"
        assert not Task.objects.exists()

    def test_it_goes_at_the_pace_of_the_key_which_each_call_counts_once(self, client, turned_on):
        token = new_key(client, rate_per_minute=2)
        assert [called(token, "task-task-list")[0] for _ in range(2)] == [False, False]
        failed, answer = called(token, "task-task-list")
        assert failed and answer["error"]["code"] == "base.api_key_rate_limited"
        listed = send(token, "tools/list").json()["error"]
        assert listed["data"]["code"] == "base.api_key_rate_limited"

    def test_a_session_sent_along_adds_nothing_to_the_key(self, client, turned_on):
        token = new_key(client, {"task": ["read"]})
        message = {
            "jsonrpc": "2.0", "id": 1, "method": "tools/call",
            "params": {"name": "inventory-category-list", "arguments": {}},
        }
        answer = post(client, "/mcp", message, HTTP_AUTHORIZATION=f"Bearer {token}", HTTP_ACCEPT=ACCEPT)
        assert result(answer)["isError"] is True


    def test_a_secret_is_refused_though_the_key_may_change_it_through_the_api(self, client, turned_on):
        token = new_key(client)
        body = {"merchant_code": "999008881"}
        through_the_api = Client().post(
            "/api/redsys/settings", json.dumps(body), content_type="application/json",
            HTTP_HOST=HOST, HTTP_AUTHORIZATION=f"Bearer {token}",
        )
        assert through_the_api.status_code == 200, through_the_api.content
        answer = send(token, "tools/call", {"name": "redsys-settings-update", "arguments": body}).json()
        assert answer["error"]["message"] == "Unknown tool: redsys-settings-update"
        assert "redsys-settings-update" not in offered(token)
