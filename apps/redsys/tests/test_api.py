"""Redsys's routes: each bound to its operation, with the permissions of whoever calls. None gives the key back, and an
API key of the business reads and changes the settings but never saves the key."""

import logging

import pytest
from live.ninja import ensure_api_parity

from apps.flow.tests.test_api import get, post
from apps.redsys import signing_key
from apps.redsys.api import router
from apps.redsys.models import Settings
from base import api_keys
from base.tenancy.tests.business import in_business_a
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import DETAILS, HOST, HUB_DB, SECRET, A, settings_saved

__all__ = ["in_business_a"]

SETTINGS_ROUTES = {
    ("GET", "/redsys/settings", "redsys.settings.get"),
    ("POST", "/redsys/settings", "redsys.settings.update"),
    ("POST", "/redsys/settings/key", "redsys.settings.set_key"),
}
#: The staff's, over the online payments and their refunds.
STAFF_ROUTES = {
    ("GET", "/redsys/payments", "redsys.payment.list"),
    ("GET", "/redsys/payments/detail", "redsys.payment.get"),
    ("GET", "/redsys/payments/receipt", "redsys.payment.receipt"),
    ("GET", "/redsys/payments/count_to_print", "redsys.payment.count_to_print"),
    ("POST", "/redsys/payments/print_receipt", "redsys.payment.print_receipt"),
    ("POST", "/redsys/payments/mark_paid", "redsys.payment.mark_paid"),
    ("POST", "/redsys/payments/mark_not_paid", "redsys.payment.mark_not_paid"),
    ("GET", "/redsys/refunds/detail", "redsys.refund.get"),
    ("GET", "/redsys/refunds/count_pending", "redsys.refund.count_pending"),
    ("POST", "/redsys/refunds/retry", "redsys.refund.retry"),
    ("POST", "/redsys/refunds/mark_done", "redsys.refund.mark_done"),
}
ROUTES = SETTINGS_ROUTES | STAFF_ROUTES
BEARER = "HTTP_AUTHORIZATION"


@pytest.fixture
def owner_client(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_owner"))
    return client


@pytest.fixture
def api_key(client, owner_client):
    """The header of an API key of the business that may do everything its maker, the owner, may."""
    made = post(owner_client, "/keys", {"name": "TPV", "rate_per_minute": 60, "scopes": {"*": ["read", "create", "update"]}})
    assert made.status_code == 200, made.content
    client.logout()
    return {BEARER: f"Bearer {made.json()['token']}"}


def call(client, method: str, path: str, body=None, **headers):
    if method == "GET":
        return client.get(f"/api{path}", HTTP_HOST=HOST, **headers)
    return client.post(f"/api{path}", body or {}, content_type="application/json", HTTP_HOST=HOST, **headers)


def test_each_route_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "redsys.", HOST) == spa_routes("redsys.") == ROUTES


@HUB_DB
def test_the_key_is_declared_secret_and_only_goes_in(client):
    schemas = client.get("/api/openapi.json", HTTP_HOST=HOST).json()["components"]["schemas"]
    own = {name: schema["properties"] for name, schema in schemas.items() if "redsys" in name.lower()}
    secret = [(name, field) for name, fields in own.items() for field, prop in fields.items() if prop.get("writeOnly")]
    assert {"redsys.SettingsOut", "redsys.PaymentOut", "redsys.RefundOut"} <= set(own)
    assert [field for _name, field in secret] == ["key"]
    assert own[secret[0][0]]["key"]["format"] == "password"


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for method, path, _operation in ROUTES:
        answer = call(client, method, path, {"key": SECRET})
        assert (answer.status_code, answer.json()["error"]["code"]) == (401, "unauthorized"), path
    assert Settings.objects.count() == 0


@HUB_DB
@pytest.mark.parametrize("role", ["hub_manager", "hub_employee"])
def test_who_runs_the_floor_neither_reads_nor_changes_them(client, make_user, role):
    client.force_login(make_user("ana", host=A.key, role=role))
    for method, path, _operation in SETTINGS_ROUTES:
        answer = call(client, method, path, {"key": SECRET} if path.endswith("key") else DETAILS)
        assert (answer.status_code, answer.json()["error"]["code"]) == (403, "permission_denied"), path
    assert Settings.objects.count() == 0


@HUB_DB
def test_the_owner_saves_them_and_no_answer_gives_the_key_back(owner_client, caplog):
    caplog.set_level(logging.DEBUG)
    answers = [
        post(owner_client, "/redsys/settings/key", {"key": SECRET}),
        post(owner_client, "/redsys/settings", DETAILS | {"table_payments": True}),
        get(owner_client, "/redsys/settings"),
    ]
    assert [answer.status_code for answer in answers] == [200, 200, 200], [answer.content for answer in answers]
    assert answers[-1].json() | DETAILS == answers[-1].json()
    assert (answers[-1].json()["ready"], answers[-1].json()["table_payments"]) == (True, True)
    row = Settings.objects.get()
    assert signing_key.of(row).get_secret_value() == SECRET
    for answer in answers:
        assert SECRET not in answer.content.decode() and row.key_token not in answer.content.decode()
    assert SECRET not in caplog.text


@HUB_DB
@pytest.mark.parametrize(
    ("path", "body"),
    [
        ("/redsys/settings/key", {"key": f"{SECRET}{'x' * 400}"}),
        ("/redsys/settings/key", {"key": [SECRET]}),
        ("/redsys/settings/key", {"secret": SECRET}),
        ("/redsys/settings", {"key": SECRET}),
        ("/redsys/settings", {"merchant_code": SECRET}),
        ("/redsys/settings", {"environment": SECRET}),
    ],
)
def test_a_422_never_repeats_what_was_sent(owner_client, caplog, path, body):
    caplog.set_level(logging.DEBUG)
    answer = post(owner_client, path, body)
    assert (answer.status_code, answer.json()["error"]["code"]) == (422, "invalid_payload")
    assert answer.json()["error"]["fields"]
    assert SECRET not in answer.content.decode() and SECRET not in caplog.text
    assert Settings.objects.count() == 0


@HUB_DB
def test_the_refusals_are_the_operations_own(owner_client, deployment):
    live = post(owner_client, "/redsys/settings", {"environment": "live"})
    assert (live.status_code, list(live.json()["error"]["fields"])) == (422, ["environment"])
    tables = post(owner_client, "/redsys/settings", {"table_payments": True})
    assert (tables.status_code, tables.json()["error"]["code"]) == (409, "redsys.terminal_details_missing")
    deployment.REDSYS_CREDENTIALS_KEY = ""
    key = post(owner_client, "/redsys/settings/key", {"key": SECRET})
    assert (key.status_code, key.json()["error"]["code"]) == (409, "redsys.key_storage_unavailable")
    assert SECRET not in key.content.decode()


@HUB_DB
def test_an_api_key_reads_and_changes_them_and_is_never_told_the_key(client, api_key):
    settings_saved()
    changed = call(client, "POST", "/redsys/settings", {"terminal": "002"}, **api_key)
    read = call(client, "GET", "/redsys/settings", **api_key)
    assert (changed.status_code, read.status_code) == (200, 200), (changed.content, read.content)
    assert (read.json()["terminal"], read.json()["key_saved"]) == ("002", True)
    sealed = Settings.objects.get().key_token
    for answer in (changed, read):
        assert SECRET not in answer.content.decode() and sealed not in answer.content.decode()


@HUB_DB
def test_an_api_key_never_saves_the_key(client, api_key):
    refused = call(client, "POST", "/redsys/settings/key", {"key": SECRET}, **api_key)
    assert refused.status_code in (401, 403) and SECRET not in refused.content.decode()
    assert Settings.objects.count() == 0
    assert api_keys._published("redsys.settings.update") and api_keys._published("redsys.settings.set_key") is None
