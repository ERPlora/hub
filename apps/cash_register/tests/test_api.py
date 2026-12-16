"""The cash register app's routes: each bound to its operation, and the main flows over HTTP.

Requests go to business A's host with Django's sync test client, which sees the test's transaction in A's own
database.
"""

import pytest
from live.ninja import ensure_api_parity

from apps.cash_register.api import router
from apps.cash_register.models import Count
from apps.cash_register.tests.conftest import HUB_DB, ctx_for, run
from apps.flow.tests.test_api import get, post
from base.tests.routes import spa_routes
from config.api import api

ROUTES = {
    ("GET", "/cash_register/settings", "cash_register.settings.get"),
    ("POST", "/cash_register/settings", "cash_register.settings.update"),
    ("GET", "/cash_register/registers", "cash_register.register.list"),
    ("GET", "/cash_register/registers/detail", "cash_register.register.get"),
    ("POST", "/cash_register/registers", "cash_register.register.create"),
    ("POST", "/cash_register/registers/update", "cash_register.register.update"),
    ("GET", "/cash_register/sessions", "cash_register.session.list"),
    ("GET", "/cash_register/sessions/current", "cash_register.session.current"),
    ("GET", "/cash_register/sessions/detail", "cash_register.session.get"),
    ("GET", "/cash_register/sessions/closing_summary", "cash_register.session.closing_summary"),
    ("POST", "/cash_register/sessions/open", "cash_register.session.open"),
    ("POST", "/cash_register/sessions/close", "cash_register.session.close"),
    ("POST", "/cash_register/sessions/auto_close", "cash_register.session.auto_close"),
    ("POST", "/cash_register/sessions/print", "cash_register.session.print"),
    ("GET", "/cash_register/movements", "cash_register.movement.list"),
    ("POST", "/cash_register/movements", "cash_register.movement.add"),
    ("GET", "/cash_register/counts", "cash_register.count.list"),
    ("POST", "/cash_register/counts", "cash_register.count.add"),
    ("GET", "/cash_register/currency", "cash_register.currency.get"),
}


@pytest.fixture
def employee_client(client, make_user):
    client.force_login(make_user("ana", role="hub_employee"))
    return client


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    return client


def test_every_route_is_bound_to_its_operation():
    routes = {
        (method, path, route.operation_id)
        for path, view in router.path_operations.items()
        for route in view.operations
        for method in route.methods
    }
    assert routes == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


def test_the_spas_route_map_names_every_cash_register_route():
    assert spa_routes("cash_register.") == ROUTES


#: The read only the scheduler asks, when the daily auto-close has something to do, and those that find what a write
#: takes by the words a person said, for the assistant's card and its check: no route and no API key.
SYSTEM_ONLY = {
    "cash_register.session.next_auto_close",
    "cash_register.session.find",
    "cash_register.session.drawer",
    "cash_register.register.find",
}


def test_every_operation_but_the_internal_reads_has_a_route_and_is_open_to_api_keys():
    from live.operations import registry

    ops = {name for name in registry if name.startswith("cash_register.")}
    assert ops - SYSTEM_ONLY == {operation for _m, _p, operation in ROUTES}
    assert all(registry[name].expose_api for name in ops - SYSTEM_ONLY)
    assert not any(registry[name].expose_api for name in SYSTEM_ONLY)


@HUB_DB
def test_an_empty_count_is_refused_over_http_and_records_nothing(employee_client):
    post(employee_client, "/cash_register/sessions/open", {"opening_balance": 10000})
    refused = post(
        employee_client,
        "/cash_register/counts",
        {"type": "closing", "denominations": {"bills": {}, "coins": {}}},
    )
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "invalid_payload"
    assert set(refused.json()["error"]["fields"]) == {"__all__"}
    assert not Count.objects.exists()


@HUB_DB
def test_an_employee_opens_records_counts_and_closes_over_http(employee_client):
    opened = post(
        employee_client, "/cash_register/sessions/open", {"opening_balance": 10000}
    )
    assert opened.status_code == 201
    session = opened.json()
    assert session["status"] == "open"
    moved = post(
        employee_client,
        "/cash_register/movements",
        {"type": "out", "amount": 500, "description": "Bread"},
    )
    assert moved.status_code == 201 and moved.json()["signed_amount"] == -500
    counted = post(
        employee_client,
        "/cash_register/counts",
        {"denominations": {"bills": {"50": 1}, "coins": {"2": 20}}},
    )
    assert counted.status_code == 201 and counted.json()["total"] == 9000
    closed = post(
        employee_client,
        "/cash_register/sessions/close",
        {"session_id": session["id"], "closing_balance": 9000},
    )
    assert closed.status_code == 200
    assert (closed.json()["expected_balance"], closed.json()["difference"]) == (
        9500,
        -500,
    )
    detail = get(
        employee_client, "/cash_register/sessions/detail", session=session["number"]
    )
    assert detail.json()["summary"]["total_cash_out"] == 500
    assert (
        get(
            employee_client, "/cash_register/movements", session_id=session["id"]
        ).json()["total"]
        == 1
    )
    assert (
        get(employee_client, "/cash_register/counts", session_id=session["id"]).json()[
            "total"
        ]
        == 1
    )
    assert get(employee_client, "/cash_register/sessions").json()["total"] == 1


@HUB_DB
def test_the_close_summary_is_read_over_http_before_closing(employee_client):
    session = post(employee_client, "/cash_register/sessions/open", {"opening_balance": 10000}).json()
    seen = get(employee_client, "/cash_register/sessions/closing_summary", closing_balance=9500)
    assert seen.status_code == 200
    assert (seen.json()["number"], seen.json()["closing_balance"], seen.json()["difference"]) == (session["number"], 9500, -500)
    asked = get(employee_client, "/cash_register/sessions/closing_summary")
    assert asked.status_code == 409
    assert asked.json()["error"]["code"] == "cash_register.closing_balance_required"
    assert get(employee_client, "/cash_register/sessions/current").json()["session"]["status"] == "open"


@HUB_DB
def test_a_blind_count_lists_the_cashier_only_the_cash_written_by_hand_until_the_session_closes(employee_client):
    run("cash_register.settings.update", {"require_blind_count": True})
    session = post(employee_client, "/cash_register/sessions/open", {"opening_balance": 10000}).json()
    post(employee_client, "/cash_register/movements", {"type": "out", "amount": 2000, "description": "Ice"})
    # What Tips records in the open session: a tip in cash, one paid out of the drawer and one by card.
    for type_, amount, method in (("in", 1200, "cash"), ("out", 50, "cash"), ("in", 300, "card")):
        run("cash_register.movement.add", {"type": type_, "amount": amount, "method_type": method, "app": "tip"})

    def listed() -> tuple[int, list[tuple[str, int, str]]]:
        page = get(employee_client, "/cash_register/movements", session_id=session["id"]).json()
        return page["total"], sorted((row["type"], row["amount"], row["app"]) for row in page["rows"])

    every_line = [("in", 300, "tip"), ("in", 1200, "tip"), ("out", 50, "tip"), ("out", 2000, "")]
    assert listed() == (1, [("out", 2000, "")])
    detail = get(employee_client, "/cash_register/sessions/detail", session=session["number"]).json()
    assert detail["summary"]["movement_count"] == 1
    # Positive control: whoever may see the expected reads every line of the same session.
    assert run("cash_register.movement.list", {"session_id": session["id"]}, ctx_for("hub_manager")).total == 4

    closed = post(employee_client, "/cash_register/sessions/close", {"session_id": session["id"], "closing_balance": 9150})
    assert closed.status_code == 200
    assert listed() == (4, every_line)


@HUB_DB
def test_a_refusal_is_the_error_envelope(employee_client):
    post(employee_client, "/cash_register/sessions/open", {"opening_balance": 100})
    response = post(
        employee_client, "/cash_register/sessions/open", {"opening_balance": 100}
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "cash_register.session_already_open"
    response = post(
        employee_client, "/cash_register/movements", {"type": "out", "amount": 101}
    )
    assert (
        response.json()["error"]["code"] == "cash_register.negative_balance_not_allowed"
    )


@HUB_DB
def test_a_bad_payload_is_a_422_by_field(employee_client):
    response = post(
        employee_client, "/cash_register/movements", {"type": "in", "amount": 0}
    )
    assert response.status_code == 422
    assert "amount" in response.json()["error"]["fields"]


@HUB_DB
def test_the_employee_neither_changes_the_settings_nor_creates_drawers(employee_client):
    assert (
        post(
            employee_client, "/cash_register/settings", {"require_blind_count": True}
        ).status_code
        == 403
    )
    assert (
        post(employee_client, "/cash_register/registers", {"name": "Bar"}).status_code
        == 403
    )
    assert get(employee_client, "/cash_register/settings").status_code == 200


@HUB_DB
def test_the_admin_sets_up_the_drawer_over_http(admin_client):
    assert (
        post(
            admin_client, "/cash_register/settings", {"auto_close_time": "23:00"}
        ).json()["auto_close_time"]
        == "23:00"
    )
    created = post(admin_client, "/cash_register/registers", {"name": "Bar"})
    assert created.status_code == 201
    renamed = post(
        admin_client,
        "/cash_register/registers/update",
        {"register_id": created.json()["id"], "name": "Terrace"},
    )
    assert renamed.json()["name"] == "Terrace"
    assert [
        r["name"] for r in get(admin_client, "/cash_register/registers").json()["rows"]
    ] == ["Terrace"]
    assert get(admin_client, "/cash_register/currency").json()["currency"] == "EUR"
    assert post(admin_client, "/cash_register/sessions/auto_close", {}).json() == {
        "closed": []
    }
    assert (
        get(admin_client, "/cash_register/sessions/current").json()["session"] is None
    )


@HUB_DB
def test_without_a_session_nothing_is_read(client):
    assert get(client, "/cash_register/sessions").status_code == 401
