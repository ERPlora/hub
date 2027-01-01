"""base over HTTP: GET /api/me (base.session.me, open to anonymous visitors) and the Home's three queries."""

import pytest
from django.urls import resolve

from base.tenancy.tests.business import HOST, HUB_DB, A
from base.tests.routes import assert_bound, published_routes
from base.tests.test_spa import B_HOST, assert_an_employee_of_a_holds_nothing_in_b

pytestmark = [HUB_DB, pytest.mark.usefixtures("hub_a")]


def test_me_is_bound_to_session_me():
    from base.api.home import router

    [route] = router.path_operations["/me"].operations
    assert (route.methods, route.operation_id) == (["GET"], "base.session.me")
    assert route.auth_param is None  # anonymous visitors get user: null, not a 401
    assert resolve("/api/me").url_name


def test_every_route_of_base_is_tagged_base_once_in_the_openapi_document():
    from config.api import api

    paths = api.get_openapi_schema(path_prefix="/api/")["paths"]
    routes = [route for methods in paths.values() for route in methods.values()]
    tags = [route["tags"] for route in routes if route["operationId"].startswith("base.")]
    assert tags
    assert tags == [["base"]] * len(tags)


def test_anonymous(client):
    response = client.get("/api/me", HTTP_HOST=HOST)
    assert response.status_code == 200
    body = response.json()
    assert (body["user"], body["permissions"], body["scope"]) == (None, [], {"kind": "host", "key": A.key})
    assert body["demo"] is None


def test_employee_on_its_host_and_elsewhere(client, make_user, hub_b):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    on_a = client.get("/api/me", HTTP_HOST=HOST).json()
    on_b = client.get("/api/me", HTTP_HOST=B_HOST).json()
    assert_an_employee_of_a_holds_nothing_in_b(on_a, on_b)


def test_language_follows_the_request(client):
    body = client.get("/api/me", HTTP_HOST=HOST, HTTP_ACCEPT_LANGUAGE="es").json()
    assert body["language"] == "es"


# The Home: base.setup.status, base.widget.list and base.bell.counters


@pytest.mark.parametrize(
    ("path", "operation"),
    [
        ("/home/setup", "base.setup.status"),
        ("/home/widgets", "base.widget.list"),
        ("/home/bell", "base.bell.counters"),
        ("/home/notices", "base.notice.list"),
    ],
)
def test_the_homes_routes_are_bound_to_its_queries(path, operation):
    assert_bound("GET", path, operation)


def test_the_list_of_an_owner_over_http(client, make_user, settings):
    settings.SHOW_UNLISTED_MODULES = False
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))

    response = client.get("/api/home/setup", HTTP_HOST=HOST)

    assert response.status_code == 200
    body = response.json()
    # Base's own steps; the modules of the store bring theirs too (VeriFactu's), and the one wall is Invoicing's while
    # the hub has no issuer.
    assert [item["key"] for item in body["items"] if item["app"] == "base"] == ["base.apps", "base.team"]
    walls = [item["key"] for item in body["items"] if item["level"] == "legal" and item["state"] == "pending"]
    assert (walls, body["blocking_pending"]) == (["invoice.business_identity"], 1)


def test_an_anonymous_visitor_gets_no_home(client):
    home = ("/api/home/setup", "/api/home/widgets", "/api/home/bell", "/api/home/notices", "/api/home/health")
    for path in (*home, "/api/system/cards"):
        response = client.get(path, HTTP_HOST=HOST)
        assert response.status_code in (401, 403), path


def test_the_openapi_publishes_every_base_route(client):
    from base.tests.test_access_routes import ROUTES as WAY_IN
    from base.tests.test_api_keys import KEY_ROUTES as KEYS
    from base.tests.test_api_docs import API_DOC_ROUTES as API_DOCS
    from base.tests.test_api_health import HEALTH_ROUTES as HEALTH
    from base.tests.test_api_help import HELP_ROUTES as HELP
    from base.tests.test_api_operations import OPERATION_ROUTES as OPERATIONS
    from base.tests.test_api_release_notes import RELEASE_NOTE_ROUTES as RELEASE_NOTES
    from base.tests.test_approvals import APPROVAL_ROUTES as APPROVALS
    from base.tests.test_custom_fields import CUSTOM_FIELD_ROUTES as CUSTOM_FIELDS
    from base.tests.test_files_api import ROUTES as FILES
    from base.tests.test_image_catalog import CATALOG_IMAGE_ROUTES as CATALOG_IMAGES
    from base.tests.test_location import LOCATION_ROUTES as LOCATIONS
    from base.tests.test_people import PEOPLE_ROUTES as PEOPLE
    from base.tests.test_qr_cards import QR_CARD_ROUTES as QR_CARDS
    from base.tests.test_api_support import SUPPORT_CHAT_ROUTES as SUPPORT_CHAT

    assert {(method, f"/api{path}", op) for method, path, op in published_routes(client, "base.", HOST)} == {
        ("GET", "/api/me", "base.session.me"),
        # The name of the person a list is filtered by. Not in PEOPLE: it is internal, so it has nothing to tell the
        # assistant.
        ("GET", "/api/people/name", "base.hub_user.get"),
        ("GET", "/api/home/setup", "base.setup.status"),
        ("GET", "/api/home/widgets", "base.widget.list"),
        ("GET", "/api/home/bell", "base.bell.counters"),
        ("GET", "/api/home/notices", "base.notice.list"),
        ("GET", "/api/apps", "base.app.list"),
        # Which app a name names (the assistant's card, hub#539).
        ("GET", "/api/apps/detail", "base.app.get"),
        # Turning an app on or off.
        ("POST", "/api/apps/enable", "base.app.enable"),
        ("POST", "/api/apps/disable", "base.app.disable"),
        # An app whose tables could not be made, tried again.
        ("POST", "/api/apps/retry", "base.app.retry"),
        ("GET", "/api/system/plan", "base.plan.usage"),
        # The cards the apps on put in System › «Usage and plan» (hub#683).
        ("GET", "/api/system/cards", "base.system.cards"),
        *DATA_ROUTES,
        # Business settings.
        ("GET", "/api/business", "base.business.get"),
        ("POST", "/api/business/logo", "base.business.logo_set"),
        ("POST", "/api/business/logo/remove", "base.business.logo_remove"),
        # System.
        ("GET", "/api/system/status", "base.system.status"),
        ("GET", "/api/system/events", "base.event.list"),
        ("GET", "/api/system/failed-events", "base.failed_event.list"),
        ("GET", "/api/system/failed-events/detail", "base.failed_event.detail"),
        ("POST", "/api/system/failed-events/retry", "base.failed_event.retry"),
        ("POST", "/api/system/failed-events/retry_all", "base.failed_event.retry_all"),
        ("POST", "/api/system/failed-events/discard", "base.failed_event.discard"),
        *FILES,
        # Assistant.
        ("POST", "/api/assistant/turn", "base.assistant.turn"),
        ("GET", "/api/assistant/usage", "base.assistant.usage"),
        ("POST", "/api/assistant/report", "base.assistant.report"),
        ("POST", "/api/assistant/browser/turn", "base.assistant.browser_turn"),
        ("POST", "/api/saas-pass", "base.saas_pass.create"),
        # «Download» of every list (BASE-F138).
        ("GET", "/api/lists/export", "base.list.export"),
    } | {
        (method, f"/api{path}", op)
        for method, path, op in (
            WAY_IN | PEOPLE | set(CUSTOM_FIELDS) | KEYS | APPROVALS | API_DOCS | LOCATIONS | CATALOG_IMAGES | HELP | HEALTH | RELEASE_NOTES
            | SUPPORT_CHAT | QR_CARDS | OPERATIONS
        )
    }


# Settings › Data: the blueprints, the loads, the export and the reset. Reading what a file brings goes by POST (a
# command that writes nothing: its body, the file, does not fit in a query string); the export by GET.
DATA_ROUTES = {
    ("GET", "/api/settings/data/blueprints", "base.blueprint.list"),
    ("POST", "/api/settings/data/blueprints/inspect", "base.blueprint.inspect"),
    ("POST", "/api/settings/data/blueprints/import", "base.blueprint.import"),
    ("GET", "/api/settings/data/export", "base.blueprint.export"),
    ("GET", "/api/settings/data/imports", "base.import.list"),
    ("GET", "/api/settings/data/imports/detail", "base.import.detail"),
    ("POST", "/api/settings/data/imports/undo", "base.import.undo"),
    ("GET", "/api/settings/data/datasets", "base.dataset.list"),
    ("POST", "/api/settings/data/reset", "base.hub.reset"),
    # The copies of the business's data: base/tests/test_data_copies.py.
    ("GET", "/api/settings/data/dumps", "base.hub.dumps"),
    ("GET", "/api/settings/data/dumps/link", "base.hub.dump_link"),
}


@pytest.mark.parametrize(("method", "path", "operation"), sorted(DATA_ROUTES))
def test_the_data_routes_are_bound_to_their_operations(method, path, operation):
    assert_bound(method, path.removeprefix("/api"), operation)


def test_an_owner_loads_a_file_over_http_bigger_than_any_other_body(client, make_user, settings):
    import base64

    from base import blueprint

    settings.DATA_UPLOAD_MAX_MEMORY_SIZE = 1024
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    zone = {"name": "Patio", "description": "", "color": "warning", "sort_order": 1}
    bundle = blueprint.archive.Bundle(
        manifest=blueprint.archive.manifest(
            name="Patio", language="es", country="ES", purpose="template", created_at="", vertical="", apps=["table"]
        ),
        data={"table.zone": [zone]},
    )
    # Beyond Django's ceiling for any other view (1 KB here): a field the schema ignores makes the body weigh more.
    padded = {"file_base64": base64.b64encode(blueprint.archive.write_zip(bundle)).decode(), "apps": ["table"], "note": "x" * 2048}

    response = client.post(
        "/api/settings/data/blueprints/import", padded, content_type="application/json", HTTP_HOST=HOST
    )

    assert response.status_code == 200, response.content
    assert response.json()["status"] == "complete"


def test_an_employee_gets_no_data_over_http(client, make_user):
    client.force_login(make_user("eva", host=A.key, role="hub_employee"))

    response = client.get("/api/settings/data/blueprints", HTTP_HOST=HOST)

    assert response.status_code == 403
    assert response.json()["error"]["code"] == "permission_denied"
