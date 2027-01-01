"""The routes of the agent, each bound to its operation."""

import pytest
from live.ninja import ensure_api_parity

from apps.agent.api import router
from apps.flow.tests.test_api import get, post
from apps.sale.tests.conftest import make_user
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import HOST, HUB_DB, A

__all__ = ["make_user"]

ROUTES = {
    ("GET", "/agent/assignments", "agent.assignment.list"),
    ("POST", "/agent/assignments", "agent.assignment.assign"),
    ("POST", "/agent/assignments/unassign", "agent.assignment.unassign"),
    ("GET", "/agent/prohibitions", "agent.prohibition.list"),
    ("GET", "/agent/plan", "agent.plan.get"),
    ("GET", "/agent/usage", "agent.usage.get"),
    ("GET", "/agent/settings", "agent.settings.get"),
    ("POST", "/agent/settings", "agent.settings.update"),
}


@pytest.fixture
def owner(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    return client


def test_each_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "agent.", HOST) == spa_routes("agent.") == ROUTES


@HUB_DB
def test_the_owner_removes_it_reads_it_back_and_assigns_it_again(owner):
    assert post(owner, "/agent/assignments/unassign", {"app": "flow"}).json()["assigned"] is False
    rows = get(owner, "/agent/assignments").json()["rows"]
    assert {row["app"]: row["assigned"] for row in rows} == {"flow": False, "whatsapp_inbox": True}
    assert get(owner, "/agent/prohibitions").json()["groups"]
    assert post(owner, "/agent/assignments", {"app": "flow"}).json()["assigned"] is True


@HUB_DB
def test_the_owner_makes_it_think_more(owner):
    assert get(owner, "/agent/settings").json() == {"level": "normal"}
    assert post(owner, "/agent/settings", {"level": "deep"}).json() == {"level": "deep"}
    assert get(owner, "/agent/settings").json() == {"level": "deep"}
    assert post(owner, "/agent/settings", {"level": "deepest"}).status_code == 422


@HUB_DB
def test_an_app_without_work_is_a_422_on_its_field(owner):
    refused = post(owner, "/agent/assignments", {"app": "task"})
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "agent.no_work"
    assert list(refused.json()["error"]["fields"]) == ["app"]


@HUB_DB
def test_an_employee_is_refused(client, make_user):
    client.force_login(make_user("leo", host=A.key, role="hub_employee"))
    assert get(client, "/agent/plan").status_code == 403
