"""The routes of Reports: each bound to its operation, with the permissions, the 422 per field and the app's gate over
HTTP. The keeping of a calculation (``reports.block.record``) has no route: only the calculations call it.

Requests go to business A's host with Django's sync test client, which sees the test's transaction."""

import uuid

import pytest
from live.ninja import ensure_api_parity

from apps.flow.tests.test_api import get, post
from apps.reports.api import router
from apps.reports.models import Block, Report
from base import activation
from base.models.activation import AppActivation
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import HOST, HUB_DB, A

ROUTES = {
    ("GET", "/reports/reports", "reports.report.list"),
    ("GET", "/reports/reports/detail", "reports.report.detail"),
    ("GET", "/reports/sources", "reports.source.list"),
    ("GET", "/reports/tools", "reports.tool.list"),
    ("GET", "/reports/reports/pdf", "reports.report.pdf"),
    ("GET", "/reports/reports/excel", "reports.report.excel"),
    ("GET", "/reports/reports/notebook", "reports.report.notebook"),
    ("GET", "/reports/blocks/csv", "reports.block.csv"),
    ("GET", "/reports/blocks/pinned", "reports.block.pinned"),
    ("POST", "/reports/reports", "reports.report.create"),
    ("POST", "/reports/reports/save", "reports.report.save"),
    ("POST", "/reports/reports/rename", "reports.report.rename"),
    ("POST", "/reports/reports/period", "reports.report.set_period"),
    ("POST", "/reports/reports/duplicate", "reports.report.duplicate"),
    ("POST", "/reports/reports/delete", "reports.report.delete"),
    ("POST", "/reports/blocks/run", "reports.block.run"),
    ("POST", "/reports/blocks/recalculate", "reports.block.recalculate"),
    ("POST", "/reports/blocks/chart", "reports.block.set_chart"),
    ("POST", "/reports/blocks/duplicate", "reports.block.duplicate"),
    ("POST", "/reports/blocks/move", "reports.block.move"),
    ("POST", "/reports/blocks/delete", "reports.block.delete"),
    ("POST", "/reports/blocks/pin", "reports.block.pin"),
    ("POST", "/reports/blocks/unpin", "reports.block.unpin"),
}


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    return client


# Binding


def test_twenty_three_routes_each_bound_to_its_operation_and_none_to_keep_a_calculation():
    assert bound_routes(router) == ROUTES
    assert "reports.block.record" not in {operation for _, _, operation in ROUTES}


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "reports.", HOST) == spa_routes("reports.") == ROUTES


# Who may


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (get(client, "/reports/reports"), post(client, "/reports/reports", {})):
        assert (response.status_code, response.json()["error"]["code"]) == (401, "unauthorized")


@HUB_DB
def test_an_employee_sees_no_report(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    for response in (get(client, "/reports/reports"), post(client, "/reports/reports", {})):
        assert (response.status_code, response.json()["error"]["code"]) == (403, "permission_denied")


@HUB_DB
def test_with_the_app_off_every_route_answers_app_inactive(admin_client):
    AppActivation.objects.filter(host=A.key, app="reports").update(state="off", chosen=False)
    activation.forget(A.key)
    response = get(admin_client, "/reports/reports")
    assert (response.status_code, response.json()["error"]["code"]) == (404, "app_inactive")


# Validation


@HUB_DB
def test_a_title_and_a_period_that_do_not_fit_are_422_on_their_fields(admin_client):
    report = post(admin_client, "/reports/reports", {}).json()
    saved = post(admin_client, "/reports/reports/save", {"id": report["id"], "title": " "})
    assert (saved.status_code, set(saved.json()["error"]["fields"])) == (422, {"title"})
    period = post(admin_client, "/reports/reports/period", {"id": report["id"], "period": "custom"})
    assert (period.status_code, set(period.json()["error"]["fields"])) == (422, {"period_to"})


@HUB_DB
def test_a_block_with_a_filter_its_list_does_not_take_is_422_on_that_filter(admin_client):
    report = post(admin_client, "/reports/reports", {}).json()
    asked = {"report_id": report["id"], "request": "Sales", "code": "show.text(1)",
             "sources": [{"key": "sales", "params": {"colour": "red"}}]}
    response = post(admin_client, "/reports/blocks/run", asked)
    assert (response.status_code, set(response.json()["error"]["fields"])) == (422, {"sources.0.params.colour"})


@HUB_DB
def test_a_report_that_is_not_there_is_404(admin_client):
    response = get(admin_client, "/reports/reports/detail", id=str(uuid.uuid7()))
    assert (response.status_code, response.json()["error"]["code"]) == (404, "not_found")


# A round trip


@HUB_DB
def test_open_save_rename_list_duplicate_and_delete_over_http(admin_client):
    opened = post(admin_client, "/reports/reports", {"sources": [{"key": "customers"}]})
    assert opened.status_code == 201
    report_id = opened.json()["id"]
    assert post(admin_client, "/reports/reports/save", {"id": report_id, "title": "Customers"}).json()["saved"] is True
    renamed = post(admin_client, "/reports/reports/rename", {"id": report_id, "title": "Our customers"})
    assert renamed.json()["title"] == "Our customers"
    assert [row["title"] for row in get(admin_client, "/reports/reports").json()["rows"]] == ["Our customers"]
    copy = post(admin_client, "/reports/reports/duplicate", {"id": report_id})
    assert (copy.status_code, copy.json()["title"]) == (201, "Copy of Our customers")
    deleted = post(admin_client, "/reports/reports/delete", {"id": report_id})
    assert (deleted.status_code, deleted.json()) == (200, {"id": report_id})
    assert Report.objects.count() == 1


@HUB_DB
def test_the_blocks_routes_change_the_chart_and_the_order(admin_client):
    report = Report.objects.create(title="Sales", saved_at="2026-11-30T10:00:00Z")
    first, second = (
        Block.objects.create(report=report, position=position, request=request)
        for position, request in ((1, "A"), (2, "B"))
    )
    assert post(admin_client, "/reports/blocks/chart", {"id": str(first.pk), "chart": "bar"}).json()["chart"] == "bar"
    assert post(admin_client, "/reports/blocks/move", {"id": str(second.pk), "position": 1}).json()["position"] == 1
    assert post(admin_client, "/reports/blocks/duplicate", {"id": str(first.pk)}).status_code == 201
    assert post(admin_client, "/reports/blocks/delete", {"id": str(first.pk)}).status_code == 200
    assert [block["request"] for block in get(admin_client, "/reports/reports/detail", id=str(report.pk)).json()["blocks"]] == [
        "B",
        "A",
    ]
    assert [tool["name"] for tool in get(admin_client, "/reports/tools", report_id=str(report.pk)).json()["tools"]] == [
        "run_block",
        "read_block",
        "cannot_answer",
    ]
    assert "customers" in {source["key"] for source in get(admin_client, "/reports/sources").json()["sources"]}


@HUB_DB
def test_the_exports_download_over_http_as_a_file_in_base64(admin_client):
    report = Report.objects.create(title="Sales", saved_at="2026-11-30T10:00:00Z")
    block = Block.objects.create(report=report, position=1, request="A", code="show.text(1)")
    for path, content_type in (
        ("/reports/reports/pdf", "application/pdf"),
        ("/reports/reports/excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"),
        ("/reports/reports/notebook", "application/x-ipynb+json"),
    ):
        response = get(admin_client, path, id=str(report.pk))
        assert (response.status_code, response.json()["content_type"]) == (200, content_type)
        assert response.json()["filename"].startswith("Sales.")
    response = get(admin_client, "/reports/blocks/csv", id=str(block.pk))
    assert (response.status_code, response.json()["error"]["code"]) == (404, "not_found")
