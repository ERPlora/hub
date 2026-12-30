"""The expense app's routes: each bound to its operation, the review over HTTP with its 422 per field, 403 and 404, and
the document streamed to whoever may see it.

Requests go to business A's host (``HOST``, scope ``A``) with Django's sync test client, which sees the test's
transaction.
"""

import base64
import json
import uuid

import pytest
from django.contrib.auth import get_user_model
from live.ninja import ensure_api_parity

from apps.expense.api import router
from apps.expense.tests.conftest import keep_file, HOST, HUB_DB, PDF, A, ready_to_confirm
from apps.invoice.tests.emailed import owned
from base.models import Membership
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

ROUTES = {
    ("GET", "/expense/expenses", "expense.expense.list"),
    ("GET", "/expense/expenses/detail", "expense.expense.get"),
    ("GET", "/expense/expenses/file", "expense.expense.file"),
    ("POST", "/expense/expenses/upload", "expense.expense.upload"),
    ("POST", "/expense/expenses/update", "expense.expense.update"),
    ("POST", "/expense/expenses/confirm", "expense.expense.confirm"),
    ("POST", "/expense/expenses/discard", "expense.expense.discard"),
    ("POST", "/expense/expenses/mark_paid", "expense.expense.mark_paid"),
    ("POST", "/expense/expenses/read_again", "expense.reading.retry"),
    ("GET", "/expense/suppliers", "expense.supplier.list"),
    ("GET", "/expense/suppliers/detail", "expense.supplier.get"),
    ("POST", "/expense/suppliers/update", "expense.supplier.update"),
    ("GET", "/expense/balance", "expense.balance.summary"),
    ("GET", "/expense/balance/breakdown", "expense.balance.breakdown"),
    ("GET", "/expense/balance/payable", "expense.balance.payable"),
    ("GET", "/expense/folder", "expense.folder.list"),
    ("GET", "/expense/bank/charges", "expense.charge.list"),
    ("GET", "/expense/bank/statements", "expense.statement.list"),
    ("POST", "/expense/bank/statements/import", "expense.statement.import"),
    ("POST", "/expense/bank/statements/delete", "expense.statement.delete"),
    ("POST", "/expense/bank/statements/upload", "expense.statement.upload"),
    ("POST", "/expense/bank/charges/upload_invoice", "expense.charge.upload_invoice"),
    ("POST", "/expense/bank/charges/mark_not_needed", "expense.charge.mark_not_needed"),
    ("POST", "/expense/bank/charges/mark_needed", "expense.charge.mark_needed"),
    ("POST", "/expense/bank/charges/unmatch", "expense.charge.unmatch"),
    ("GET", "/expense/bank/charges/candidates", "expense.charge.candidates"),
    ("GET", "/expense/bank/charges/summary", "expense.charge.summary"),
    ("POST", "/expense/bank/charges/link", "expense.charge.link"),
    ("GET", "/expense/settings", "expense.settings.get"),
    ("POST", "/expense/settings/update", "expense.settings.update"),
}


def get(client, path, host=HOST, headers=None, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=host, headers=headers or {})


def post(client, path, data, host=HOST, **headers):
    return client.post(f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=host, **headers)


def logged_in(client, role):
    user = get_user_model().objects.create_user(username=role, password="pw")
    Membership.objects.create(user=user, host=A.key, role=role)
    client.force_login(user)
    return client


def test_each_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "expense.", HOST) == spa_routes("expense.") == ROUTES


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (get(client, "/expense/expenses"), post(client, "/expense/expenses/confirm", {"id": "x"})):
        assert response.status_code == 401


@HUB_DB
def test_an_employee_does_not_see_the_expenses(client):
    response = get(logged_in(client, "hub_employee"), "/expense/expenses")
    assert (response.status_code, response.json()["error"]["code"]) == (403, "permission_denied")


@HUB_DB
@pytest.mark.usefixtures("hub_files")
def test_upload_review_and_confirm_over_http(client):
    client = logged_in(client, "hub_admin")
    content = base64.b64encode(PDF).decode()
    uploaded = post(client, "/expense/expenses/upload", {"name": "march.pdf", "content_base64": content})
    assert (uploaded.status_code, uploaded.json()["existing"]) == (200, False)
    expense_id = uploaded.json()["expense"]["id"]
    refused = post(client, "/expense/expenses/confirm", {"id": expense_id})
    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "expense.still_reading")
    assert post(client, "/expense/expenses/upload", {"name": "again.pdf", "content_base64": content}).json()["existing"]


@HUB_DB
def test_what_confirming_lacks_is_said_field_by_field(client):
    expense = ready_to_confirm(number="", lines=[])
    response = post(logged_in(client, "hub_admin"), "/expense/expenses/confirm", {"id": str(expense.id)})
    assert response.status_code == 422
    assert set(response.json()["error"]["fields"]) == {"number", "vat_breakdown"}


# The form sends a VAT line's base left empty, and the VAT it cannot work out without it, as null: the type check said
# «Introduce un número entero.» of amounts that take cents.
@HUB_DB
def test_a_vat_line_left_empty_says_to_fill_it_in(client):
    expense = ready_to_confirm()
    line = {"base": None, "rate": "21", "tax": None}
    response = post(
        logged_in(client, "hub_admin"),
        "/expense/expenses/update",
        {"id": str(expense.id), "vat_breakdown": [line]},
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.status_code == 422
    fill_in = "Rellena esto para confirmar el gasto."
    assert response.json()["error"]["fields"] == {"vat_breakdown.0.base": fill_in, "vat_breakdown.0.tax": fill_in}


@HUB_DB
@pytest.mark.usefixtures("issuer")
def test_the_balance_answers_a_past_quarter_and_refuses_a_period_that_is_not_one(client):
    client = logged_in(client, "hub_accountant")
    quarter = get(client, "/expense/balance", period="2025-Q2")
    assert (quarter.status_code, quarter.json()["date_from"], quarter.json()["date_to"]) == (200, "2025-04-01", "2025-06-30")
    for path in ("/expense/balance", "/expense/balance/breakdown"):
        refused = get(client, path, period="2025-Q5")
        assert (refused.status_code, refused.json()["error"]["code"]) == (422, "invalid_payload")
        assert all(field.startswith("params.period") for field in refused.json()["error"]["fields"])
    not_started = get(client, "/expense/balance", period="2999")
    assert (not_started.status_code, not_started.json()["error"]["code"]) == (422, "invoice.revenue_not_started")


@HUB_DB
def test_a_missing_expense_is_404(client):
    response = get(logged_in(client, "hub_admin"), "/expense/expenses/detail", id=str(uuid.uuid7()))
    assert (response.status_code, response.json()["error"]["code"]) == (404, "not_found")


@HUB_DB
@pytest.mark.usefixtures("hub_files")
def test_the_document_is_streamed_or_answered_whole(client):
    expense = ready_to_confirm(file_key="expense/a.pdf", file_name="march.pdf", file_size=len(PDF))
    keep_file("expense/a.pdf")
    client = logged_in(client, "hub_accountant")
    streamed = get(client, "/expense/expenses/file", id=str(expense.id), inline="true")
    assert (streamed.status_code, b"".join(streamed.streaming_content)) == (200, PDF)
    assert streamed["Content-Disposition"].startswith("inline; filename*=UTF-8''2026-03-14%20Iberdrola%20F-2026-12.pdf")
    described = get(client, "/expense/expenses/file", headers={"Accept": "application/json"}, id=str(expense.id))
    assert described.json()["name"] == "2026-03-14 Iberdrola F-2026-12.pdf"
    assert base64.b64decode(described.json()["content_base64"]) == PDF


@HUB_DB
@pytest.mark.usefixtures("hub_files")
def test_the_document_is_streamed_without_reading_it_whole_first(client, monkeypatch):
    def read_whole(scope, key):
        raise AssertionError(f"{key} read whole")

    monkeypatch.setattr("apps.expense.queries.expenses.read", read_whole)
    expense = ready_to_confirm(file_key="expense/a.pdf", file_name="march.pdf", file_size=len(PDF))
    keep_file("expense/a.pdf")
    streamed = get(logged_in(client, "hub_accountant"), "/expense/expenses/file", id=str(expense.id))
    assert b"".join(streamed.streaming_content) == PDF


@HUB_DB
def test_a_manager_never_reads_the_bank_over_http(client):
    answer = get(logged_in(client, "hub_manager"), "/expense/bank/charges")
    assert answer.status_code == 403


@HUB_DB
def test_a_statement_is_imported_over_http(client):
    rows = [{"date": "2026-10-03", "description": "CAFE", "amount": 150}]
    answer = post(logged_in(client, "hub_owner"), "/expense/bank/statements/import", {"name": "october.csv", "rows": rows})
    assert answer.status_code == 200, answer.content
    assert (answer.json()["added"], answer.json()["statement"]["file_name"]) == (1, "october.csv")


@HUB_DB
def test_the_settings_are_saved_over_http_by_whoever_manages_them(client):
    refused = post(logged_in(client, "hub_accountant"), "/expense/settings/update", {"remind_enabled": True})
    assert (refused.status_code, refused.json()["error"]["code"]) == (403, "permission_denied")
    client.logout()
    manager = logged_in(client, "hub_manager")
    owned(team=("ana@gestoria.es",))
    wrong = post(manager, "/expense/settings/update", {"send_to": ["luis at gestoria"]})
    assert (wrong.status_code, list(wrong.json()["error"]["fields"])) == (422, ["send_to.0"])
    saved = post(manager, "/expense/settings/update", {"send_enabled": True, "send_to": ["ana@gestoria.es"]})
    assert (saved.status_code, saved.json()["send_to"]) == (200, ["ana@gestoria.es"])
    assert get(manager, "/expense/settings").json()["send_enabled"] is True
