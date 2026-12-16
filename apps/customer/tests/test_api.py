"""The customer app's routes: each bound to its operation, and the flows over HTTP.

Requests go to business A's host (``hub_a``, in its own database) with Django's sync test client, which sees the
test's transaction. The two purchase commands have no route: only the system runs them.
"""

import json
import uuid

import pytest
from live.ninja import ensure_api_parity

from apps.customer.api import router
from apps.customer.models import CustomField
from apps.flow.tests.test_api import get, post
from config.api import api

from .conftest import HOST, HUB_DB, B

ROUTES = {
    ("GET", "/customer/customers", "customer.customer.list"),
    ("GET", "/customer/customers/detail", "customer.customer.detail"),
    ("GET", "/customer/customers/stats", "customer.customer.stats"),
    ("GET", "/customer/customers/by_phone", "customer.customer.by_phone"),
    ("GET", "/customer/customers/export", "customer.customer.export"),
    ("POST", "/customer/customers", "customer.customer.create"),
    ("POST", "/customer/customers/update", "customer.customer.update"),
    ("POST", "/customer/customers/import", "customer.customer.import"),
    ("POST", "/customer/customers/set_groups", "customer.customer.set_groups"),
    ("POST", "/customer/customers/set_tags", "customer.customer.set_tags"),
    ("POST", "/customer/customers/delete", "customer.customer.delete"),
    ("POST", "/customer/customers/merge", "customer.customer.merge"),
    ("POST", "/customer/customers/erase", "customer.customer.erase"),
    ("GET", "/customer/groups", "customer.group.list"),
    ("GET", "/customer/groups/detail", "customer.group.detail"),
    ("POST", "/customer/groups", "customer.group.create"),
    ("POST", "/customer/groups/update", "customer.group.update"),
    ("POST", "/customer/groups/delete", "customer.group.delete"),
    ("GET", "/customer/tags", "customer.tag.list"),
    ("GET", "/customer/tags/detail", "customer.tag.detail"),
    ("POST", "/customer/tags", "customer.tag.create"),
    ("POST", "/customer/tags/update", "customer.tag.update"),
    ("POST", "/customer/tags/delete", "customer.tag.delete"),
    ("GET", "/customer/fields", "customer.field.list"),
    ("GET", "/customer/fields/detail", "customer.field.detail"),
    ("POST", "/customer/fields", "customer.field.create"),
    ("POST", "/customer/fields/update", "customer.field.update"),
    ("POST", "/customer/fields/delete", "customer.field.delete"),
    ("GET", "/customer/activity", "customer.activity.list"),
    ("POST", "/customer/activity", "customer.activity.add"),
    ("POST", "/customer/notes", "customer.note.add"),
    ("GET", "/customer/purchases", "customer.purchase.list"),
    ("GET", "/customer/purchases/divergences", "customer.purchase.divergences"),
    ("GET", "/customer/consents", "customer.consent.history"),
    ("GET", "/customer/consents/state", "customer.consent.state"),
    ("POST", "/customer/consents/grant", "customer.consent.grant"),
    ("POST", "/customer/consents/withdraw", "customer.consent.withdraw"),
    ("GET", "/customer/orders", "customer.order.list"),
    ("GET", "/customer/orders/customer", "customer.order.customer"),
    ("POST", "/customer/orders/link", "customer.order.link"),
    ("GET", "/customer/health", "customer.health.detail"),
    ("POST", "/customer/health/grant", "customer.health.grant"),
    ("POST", "/customer/health/withdraw", "customer.health.withdraw"),
    ("POST", "/customer/health/update", "customer.health.update"),
}


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    return client


@pytest.fixture
def employee_client(client, make_user):
    client.force_login(make_user("ana", role="hub_employee"))
    return client


# Binding


def test_every_route_is_bound_to_its_operation():
    routes = {
        (method, path, route.operation_id)
        for path, view in router.path_operations.items()
        for route in view.operations
        for method in route.methods
    }
    assert routes == ROUTES


def test_the_purchase_commands_have_no_route():
    bound = {operation for _, _, operation in ROUTES}
    assert {"customer.purchase.record", "customer.purchase.void", "customer.purchase.refund"}.isdisjoint(bound)


def test_restoring_a_deleted_card_has_no_route():
    # Only the system restores a card: its one door is the recovery from a separate copy (BASE-F114, CUSTOMER-F33).
    bound = {operation for _, _, operation in ROUTES}
    assert "customer.customer.restore" not in bound


def test_recovering_a_card_from_a_copy_has_no_route():
    # Only the system makes again a card the business no longer has, with what hung from it in the copy (hub#1285).
    bound = {operation for _, _, operation in ROUTES}
    assert "customer.customer.recover" not in bound


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB  # the host gate reads the registry's row of the hub (base.middleware)
def test_openapi_names_every_route_after_its_operation(client):
    paths = client.get("/api/openapi.json", HTTP_HOST=HOST).json()["paths"]
    served = {
        (method.upper(), path.removeprefix("/api"), op["operationId"])
        for path, methods in paths.items()
        for method, op in methods.items()
        if op["operationId"].startswith("customer.")
    }
    assert served == ROUTES


# Authentication and permissions


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (
        get(client, "/customer/customers"),
        post(client, "/customer/customers", {"name": "x"}),
    ):
        assert (response.status_code, response.json()["error"]["code"]) == (
            401,
            "unauthorized",
        )


@HUB_DB
def test_the_employee_works_the_counter_but_neither_exports_nor_deletes(
    employee_client,
):
    created = post(employee_client, "/customer/customers", {"name": "Ana"})
    assert created.status_code == 201
    customer_id = created.json()["id"]
    assert get(employee_client, "/customer/customers").status_code == 200
    for response in (
        get(employee_client, "/customer/customers/export"),
        post(employee_client, "/customer/customers/delete", {"id": customer_id}),
    ):
        assert (response.status_code, response.json()["error"]["code"]) == (
            403,
            "permission_denied",
        )
    # A group is a manager's, so the employee is asked for a manager's PIN, not refused (test_approvals.py).
    response = post(employee_client, "/customer/groups", {"name": "VIP"})
    assert (response.status_code, response.json()["error"]["code"]) == (
        403,
        "requires_elevation",
    )


@HUB_DB
def test_a_role_on_a_is_no_role_on_b(admin_client, hub_b):
    assert (
        get(admin_client, "/customer/customers", host=f"{B.key}.localhost").status_code == 403
    )


# A group, a tag or a field by its id: what a link to its window over the list opens


CONFIGURED = (
    ("/customer/groups", {"name": "VIP"}, "customer.group_unavailable"),
    ("/customer/tags", {"name": "Allergic"}, "customer.tag_unavailable"),
    ("/customer/fields", {"name": "Shoe size"}, "customer.field_unavailable"),
)


@HUB_DB
@pytest.mark.parametrize(("path", "body", "code"), CONFIGURED)
def test_a_link_reads_the_row_of_its_list_by_its_id(admin_client, path, body, code):
    row = post(admin_client, path, body).json()
    read = get(admin_client, f"{path}/detail", id=row["id"])
    assert (read.status_code, read.json()) == (200, get(admin_client, path).json()["rows"][0])
    missing = get(admin_client, f"{path}/detail", id=str(uuid.uuid7()))
    assert (missing.status_code, missing.json()["error"]["code"]) == (404, code)


@HUB_DB
@pytest.mark.parametrize(("path", "body", "code"), CONFIGURED)
def test_another_business_does_not_read_it(client, make_user, hub_b, path, body, code):
    client.force_login(make_user("boss", role="hub_admin"))
    row = post(client, path, body).json()
    client.force_login(make_user("eve", host=B.key, role="hub_admin"))
    read = get(client, f"{path}/detail", host=f"{B.key}.localhost", id=row["id"])
    assert (read.status_code, read.json()["error"]["code"]) == (404, code)


# Validation


@HUB_DB
def test_an_invalid_card_is_422_per_field(admin_client):
    response = post(
        admin_client,
        "/customer/customers",
        {"name": "", "email": "ana@", "country": "Spain"},
    )
    assert response.status_code == 422
    error = response.json()["error"]
    assert (error["code"], set(error["fields"])) == (
        "invalid_payload",
        {"name", "email", "country"},
    )
    assert error["fields"]["email"] == "Enter a valid email."


@HUB_DB
def test_a_bad_phone_is_422_under_the_phone(admin_client):
    error = post(
        admin_client, "/customer/customers", {"name": "Ana", "phone": "600111"}
    ).json()["error"]
    assert (error["code"], list(error["fields"])) == (
        "customer.phone_invalid",
        ["phone"],
    )


@HUB_DB
def test_a_customer_needs_its_id_or_a_reference(admin_client):
    response = get(admin_client, "/customer/customers/detail")
    assert response.status_code == 422
    assert response.json()["error"]["fields"] == {
        "customer": "Give the customer's id, or their name, phone or email."
    }


@HUB_DB
def test_a_deleted_group_is_named_in_the_422(admin_client):
    customer = post(admin_client, "/customer/customers", {"name": "Ana"}).json()
    gone = str(uuid.uuid7())
    response = post(
        admin_client,
        "/customer/customers/set_groups",
        {"id": customer["id"], "group_ids": [gone]},
    )
    assert (response.status_code, response.json()) == (
        422,
        {
            "error": {
                "code": "customer.group_unavailable",
                "message": "That group no longer exists.",
                "fields": {"groups": "That group no longer exists."},
                "unavailable_ids": [gone],
            }
        },
    )


@HUB_DB
def test_a_limit_over_100_is_422(admin_client):
    response = get(admin_client, "/customer/customers", limit=101)
    assert (response.status_code, set(response.json()["error"]["fields"])) == (
        422,
        {"limit"},
    )


@HUB_DB
def test_an_unknown_card_is_404_with_the_apps_code(admin_client):
    response = get(admin_client, "/customer/customers/detail", id=str(uuid.uuid7()))
    assert (response.status_code, response.json()["error"]["code"]) == (
        404,
        "customer.customer_unavailable",
    )


# The flows over HTTP


@HUB_DB
def test_the_card_round_trip(admin_client):  # noqa: PLR0915
    created = post(
        admin_client,
        "/customer/customers",
        {"name": "Ana García", "phone": "600 111 222"},
    ).json()
    customer_id = created["id"]
    assert (created["phone"], created["custom_fields"], created["consent"]) == (
        "+34600111222",
        [],
        [],
    )

    page = get(admin_client, "/customer/customers", search="garcia").json()
    assert ([row["id"] for row in page["rows"]], page["total"]) == ([customer_id], 1)
    assert (
        get(admin_client, "/customer/customers/detail", customer="600 111 222").json()[
            "id"
        ]
        == customer_id
    )
    assert [
        row["id"]
        for row in get(
            admin_client, "/customer/customers/by_phone", phone="34600111222"
        ).json()["rows"]
    ] == [customer_id]
    assert get(admin_client, "/customer/customers/stats").json() == {
        "total": 1,
        "active": 1,
        "vip": 0,
        "total_revenue": 0,
    }

    field = post(
        admin_client, "/customer/fields", {"name": "Allergies", "is_required": True}
    ).json()
    assert (
        post(
            admin_client,
            "/customer/fields/update",
            {"field": "allergies", "sort_order": 3},
        ).json()["sort_order"]
        == 3
    )
    rejected = post(
        admin_client,
        "/customer/customers/update",
        {"id": customer_id, "field_values": []},
    )
    assert (rejected.status_code, rejected.json()["error"]["code"]) == (
        422,
        "customer.field_required",
    )
    updated = post(
        admin_client,
        "/customer/customers/update",
        {
            "customer": "Ana García",
            "email": "ana@example.com",
            "field_values": [{"field_id": field["id"], "value": "Latex"}],
        },
    ).json()
    assert (updated["email"], updated["custom_fields"][0]["value"]) == (
        "ana@example.com",
        "Latex",
    )

    group = post(admin_client, "/customer/groups", {"name": "VIP"})
    assert group.status_code == 201
    assert (
        post(admin_client, "/customer/groups", {"name": "vip"}).json()["error"]["code"]
        == "customer.group_name_taken"
    )
    assert post(
        admin_client,
        "/customer/customers/set_groups",
        {"id": customer_id, "groups": ["VIP"]},
    ).json()["group_ids"] == [group.json()["id"]]
    assert (
        get(admin_client, "/customer/groups").json()["rows"][0]["customer_count"] == 1
    )
    tag = post(admin_client, "/customer/tags", {"name": "Moroso"}).json()
    assert post(
        admin_client,
        "/customer/customers/set_tags",
        {"id": customer_id, "tag_ids": [tag["id"]]},
    ).json()["tag_ids"] == [tag["id"]]
    assert (
        post(
            admin_client, "/customer/tags/update", {"id": tag["id"], "color": "danger"}
        ).json()["color"]
        == "danger"
    )
    assert get(admin_client, "/customer/tags").json()["total"] == 1

    note = post(
        admin_client,
        "/customer/notes",
        {"customer_id": customer_id, "content": "Prefers mornings"},
    )
    assert (note.status_code, note.json()["kind"]) == (201, "note_added")
    entry = post(
        admin_client,
        "/customer/activity",
        {"customer_id": customer_id, "kind": "appointment.visit", "title": "Visit"},
    )
    assert entry.status_code == 201
    assert [
        row["kind"]
        for row in get(
            admin_client, "/customer/activity", customer_id=customer_id
        ).json()["rows"]
    ] == [
        "appointment.visit",
        "note_added",
    ]

    granted = post(
        admin_client,
        "/customer/consents/grant",
        {"customer_id": customer_id, "channel": "email"},
    )
    assert (granted.status_code, granted.json()["contact_point"]) == (
        201,
        "ana@example.com",
    )
    assert (
        post(
            admin_client,
            "/customer/consents/withdraw",
            {"customer_id": customer_id, "channel": "email"},
        ).status_code
        == 201
    )
    assert [
        row["state"]
        for row in get(
            admin_client, "/customer/consents/state", customer_id=customer_id
        ).json()["rows"]
    ] == ["withdrawn"]
    assert (
        get(admin_client, "/customer/consents", customer_id=customer_id).json()["total"]
        == 2
    )

    order = str(uuid.uuid7())
    assert (
        post(
            admin_client,
            "/customer/orders/link",
            {"order_id": order, "customer_id": customer_id},
        ).json()["customer_id"]
        == customer_id
    )
    assert get(admin_client, "/customer/orders/customer", order_id=order).json() == {
        "order_id": order,
        "customer_id": customer_id,
    }
    assert [
        row["order_id"]
        for row in get(
            admin_client, "/customer/orders", customer_id=customer_id
        ).json()["rows"]
    ] == [order]
    assert (
        get(admin_client, "/customer/purchases", customer_id=customer_id).json()[
            "total"
        ]
        == 0
    )
    assert get(admin_client, "/customer/purchases/divergences").json()["rows"] == []

    exported = get(admin_client, "/customer/customers/export").json()
    assert (exported["filename"], exported["rows"]) == ("customers.csv", 1)
    assert "'+34600111222" in exported["csv"]

    duplicate = post(
        admin_client,
        "/customer/customers",
        {"name": "ana garcia", "tax_id": "12345678Z"},
    ).json()
    merged = post(
        admin_client,
        "/customer/customers/merge",
        {"id": customer_id, "absorbed_id": duplicate["id"]},
    ).json()
    assert merged["tax_id"] == "12345678Z"

    assert post(
        admin_client, "/customer/fields/delete", {"id": field["id"]}
    ).json() == {"id": field["id"]}
    assert not CustomField.objects.exists()
    assert post(admin_client, "/customer/tags/delete", {"tag": "Moroso"}).json() == {
        "id": tag["id"]
    }
    assert (
        post(admin_client, "/customer/groups/delete", {"group": "VIP"}).status_code
        == 200
    )
    assert (
        post(
            admin_client, "/customer/groups/update", {"group": "VIP", "name": "Gold"}
        ).status_code
        == 404
    )

    assert post(
        admin_client, "/customer/customers/delete", {"id": customer_id}
    ).json() == {"id": customer_id}
    assert (
        get(admin_client, "/customer/customers/detail", id=customer_id).status_code
        == 404
    )
    assert post(
        admin_client, "/customer/customers/erase", {"id": customer_id, "reason": "GDPR"}
    ).json() == {"id": customer_id}


@HUB_DB
def test_the_import_over_http(admin_client):
    response = post(
        admin_client,
        "/customer/customers/import",
        {"rows": [{"name": "Ana", "phone": "600111222"}, {"name": ""}]},
    )
    assert response.status_code == 200
    body = response.json()
    assert (body["created"], body["skipped"], body["rows"][1]["errors"]) == (
        1,
        1,
        {"name": "This field is required."},
    )


@HUB_DB
@pytest.mark.parametrize(
    ("language", "required"),
    [("en", "This field is required."), ("es", "Este campo es obligatorio.")],
)
def test_an_imported_row_without_a_name_is_refused_as_the_card_by_hand_is(admin_client, language, required):
    def send(path, data):
        return admin_client.post(
            f"/api{path}",
            json.dumps(data),
            content_type="application/json",
            HTTP_HOST=HOST,
            HTTP_ACCEPT_LANGUAGE=language,
        )

    imported = send("/customer/customers/import", {"rows": [{"name": ""}, {"name": "   ", "email": "bea@example.com"}]})
    by_hand = send("/customer/customers", {"email": "bea@example.com"})
    assert [row["errors"] for row in imported.json()["rows"]] == [{"name": required}] * 2
    assert (by_hand.status_code, by_hand.json()["error"]["fields"]) == (422, {"name": required})


# Health data (CUSTOMER-F32)


@HUB_DB
def test_the_health_block_over_http(employee_client):
    ana = post(employee_client, "/customer/customers", {"name": "Ana"}).json()
    refused = post(
        employee_client, "/customer/health/update", {"customer_id": ana["id"], "allergies": "PPD"}
    )
    assert (refused.status_code, refused.json()["error"]["code"]) == (
        409,
        "customer.health_consent_required",
    )
    granted = post(
        employee_client,
        "/customer/health/grant",
        {"customer_id": ana["id"], "notice_text": "I let this business keep my allergies."},
    )
    assert (granted.status_code, granted.json()["consent"]) == (200, "granted")
    saved = post(
        employee_client,
        "/customer/health/update",
        {"customer_id": ana["id"], "allergies": "PPD", "sensitivity_test_result": "positive"},
    )
    assert (saved.status_code, saved.json()["error"]["fields"]) == (
        422,
        {"sensitivity_test_on": "Enter the date of the test."},
    )
    saved = post(
        employee_client, "/customer/health/update", {"customer_id": ana["id"], "allergies": "PPD"}
    )
    assert (saved.status_code, saved.json()["allergies"]) == (200, "PPD")
    block = get(employee_client, "/customer/health", customer_id=ana["id"]).json()
    assert (block["consent"], block["allergies"]) == ("granted", "PPD")
    gone = post(employee_client, "/customer/health/withdraw", {"customer_id": ana["id"]})
    assert (gone.status_code, gone.json()["consent"], gone.json()["allergies"]) == (
        200,
        "withdrawn",
        "",
    )
