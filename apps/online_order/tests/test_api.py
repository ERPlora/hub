"""Online orders' routes: each bound to its operation, with the permissions of whoever calls.

Requests go to business A's host (``HOST``, scope ``A``) with Django's sync test client, which sees the test's
transaction.
"""

import base64
import json

import pytest
from live.ninja import ensure_api_parity

from apps.flow.tests.test_api import get, post
from apps.online_order.api import router
from apps.online_order.models import TableCode
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import HOST, HUB_DB, A, make_table

ROUTES = {
    ("GET", "/online_order/qr_codes", "online_order.qr_code.list"),
    ("POST", "/online_order/qr_codes/regenerate", "online_order.qr_code.regenerate"),
    ("GET", "/online_order/qr_codes/pdf", "online_order.qr_code.pdf"),
    ("GET", "/online_order/pickup/qr", "online_order.pickup.qr"),
    ("POST", "/online_order/qr_codes/print", "online_order.qr_code.print"),
    ("GET", "/online_order/orders", "online_order.order.list"),
    ("GET", "/online_order/orders/count_pending", "online_order.order.count_pending"),
    ("POST", "/online_order/orders/accept", "online_order.order.accept"),
    ("POST", "/online_order/orders/reject", "online_order.order.reject"),
    ("GET", "/online_order/settings", "online_order.settings.get"),
    ("POST", "/online_order/settings", "online_order.settings.update"),
    ("GET", "/online_order/delivery_zones", "online_order.delivery_zone.list"),
    ("POST", "/online_order/delivery_zones", "online_order.delivery_zone.create"),
    ("POST", "/online_order/delivery_zones/update", "online_order.delivery_zone.update"),
    ("POST", "/online_order/delivery_zones/delete", "online_order.delivery_zone.delete"),
}


@pytest.fixture
def manager_client(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_manager"))
    return client


@pytest.fixture
def employee_client(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    return client


def test_each_route_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB  # the host gate reads the registry's row of the hub (base.middleware)
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "online_order.", HOST) == spa_routes("online_order.") == ROUTES


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (get(client, "/online_order/qr_codes"), post(client, "/online_order/qr_codes/regenerate", {})):
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"


@HUB_DB
def test_a_manager_regenerates_a_table_s_code_and_reads_it(manager_client):
    table = make_table("4")
    made = post(manager_client, "/online_order/qr_codes/regenerate", {"table": "4"})
    assert made.status_code == 200
    assert made.json()["table_id"] == str(table.id)
    listed = get(manager_client, "/online_order/qr_codes")
    assert listed.status_code == 200
    [row] = listed.json()["rows"]
    assert (row["code"], row["url"]) == (made.json()["code"], made.json()["url"])
    assert row["url"].startswith(f"http://{HOST}/p/{A.key}/order/")


@HUB_DB
def test_a_manager_downloads_the_cards_of_the_tables_asked_for(manager_client):
    four, five = make_table("4"), make_table("5")
    for table in (four, five):
        post(manager_client, "/online_order/qr_codes/regenerate", {"id": str(table.id)})
    response = get(manager_client, "/online_order/qr_codes/pdf", table_ids=[str(four.id), str(five.id)])
    assert response.status_code == 200
    assert response.json()["filename"] == "Table QR codes.pdf"
    assert base64.b64decode(response.json()["content_base64"]).startswith(b"%PDF-")


@HUB_DB
def test_the_cards_page_of_the_platform_s_window_is_served_as_html_framed_only_by_the_hub_and_running_nothing(manager_client):
    four = make_table("4")
    post(manager_client, "/online_order/qr_codes/regenerate", {"id": str(four.id)})
    asked = {"source": "online_order.qr_code.cards", "params": json.dumps({"table_ids": [str(four.id)]})}
    response = get(manager_client, "/qr_cards/page", **asked)
    assert (response.status_code, response["Content-Type"]) == (200, "text/html; charset=utf-8")
    assert '<p class="qr-card__title">Table 4</p>' in response.content.decode()
    assert response["Content-Security-Policy"].split("; ") == [
        "default-src 'none'",
        "style-src 'unsafe-inline'",
        "img-src data:",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
    ]
    assert (response["X-Frame-Options"], response["Cache-Control"]) == ("SAMEORIGIN", "no-store")


@HUB_DB
def test_a_manager_prints_a_table_s_card_on_the_receipt_printer(manager_client):
    four = make_table("4")
    post(manager_client, "/online_order/qr_codes/regenerate", {"id": str(four.id)})
    post(manager_client, "/printing/printers", {"name": "Till", "kind": "network", "address": "192.168.1.50", "usage": "receipt"})
    response = post(manager_client, "/online_order/qr_codes/print", {"table": "4"})
    assert response.status_code == 200
    assert response.json()["printer"] == "Till"


@HUB_DB
def test_an_employee_neither_reads_nor_regenerates(employee_client):
    table = make_table("4")
    responses = (
        get(employee_client, "/online_order/qr_codes"),
        post(employee_client, "/online_order/qr_codes/regenerate", {"id": str(table.id)}),
    )
    for response in responses:
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "permission_denied"
    assert TableCode.objects.count() == 0


@HUB_DB
def test_a_table_not_said_is_a_422(manager_client):
    response = post(manager_client, "/online_order/qr_codes/regenerate", {})
    assert response.status_code == 422


@HUB_DB
def test_an_employee_reads_the_waiting_orders_and_accepts_one(employee_client, table_code, dishes):
    from apps.online_order.models import Order

    from .conftest import run, visitor

    line = {"product_id": str(dishes["cola"].id)}
    sent = run("online_order.public.send", {"code": table_code, "lines": [line]}, visitor())
    listed = get(employee_client, "/online_order/orders")
    assert (listed.status_code, [row["id"] for row in listed.json()["rows"]]) == (200, [str(sent.id)])
    counted = get(employee_client, "/online_order/orders/count_pending")
    assert (counted.status_code, counted.json()) == (200, {"count": 0})
    accepted = post(employee_client, "/online_order/orders/accept", {"id": str(sent.id)})
    assert (accepted.status_code, accepted.json()["status"]) == (200, "accepted")
    again = post(employee_client, "/online_order/orders/reject", {"id": str(sent.id)})
    assert (again.status_code, again.json()["error"]["code"]) == (409, "online_order.order_decided")
    assert Order.objects.get().status == "accepted"


@HUB_DB
def test_the_owner_turns_on_accepting_orders_automatically_and_a_manager_may_not(client, make_user):
    client.force_login(make_user("owner", host=A.key, role="hub_owner"))
    saved = post(client, "/online_order/settings", {"auto_accept": True})
    assert (saved.status_code, saved.json()["auto_accept"], saved.json()["only_when_open"]) == (200, True, False)
    assert get(client, "/online_order/settings").json()["auto_accept"] is True
    client.force_login(make_user("boss", host=A.key, role="hub_manager"))
    for response in (get(client, "/online_order/settings"), post(client, "/online_order/settings", {"auto_accept": False})):
        assert (response.status_code, response.json()["error"]["code"]) == (403, "permission_denied")


@HUB_DB
def test_the_owner_turns_on_delivery_and_creates_changes_and_deletes_a_zone_and_a_manager_may_not(client, make_user):
    owner = make_user("owner", host=A.key, role="hub_owner")
    client.force_login(owner)
    switched = post(client, "/online_order/settings", {"delivery_orders": True})
    assert (switched.status_code, switched.json()["delivery_orders"]) == (200, True)
    centre = {"name": "Centre", "postal_codes": ["28001"], "delivery_fee": 250}
    made = post(client, "/online_order/delivery_zones", centre)
    assert (made.status_code, made.json()["postal_codes"], made.json()["delivery_fee"]) == (201, ["28001"], 250)
    taken = post(client, "/online_order/delivery_zones", {"name": "North", "postal_codes": ["28001"]})
    assert (taken.status_code, taken.json()["error"]["code"]) == (409, "online_order.postal_code_taken")
    empty = post(client, "/online_order/delivery_zones", {"name": "North", "postal_codes": []})
    assert empty.status_code == 422
    zone_id = made.json()["id"]
    changed = post(client, "/online_order/delivery_zones/update", {"id": zone_id, "min_order": 1500})
    assert (changed.status_code, changed.json()["min_order"]) == (200, 1500)
    listed = get(client, "/online_order/delivery_zones")
    assert (listed.status_code, [row["name"] for row in listed.json()["rows"]]) == (200, ["Centre"])
    client.force_login(make_user("boss", host=A.key, role="hub_manager"))
    for response in (
        get(client, "/online_order/delivery_zones"),
        post(client, "/online_order/delivery_zones/delete", {"id": zone_id}),
    ):
        assert (response.status_code, response.json()["error"]["code"]) == (403, "permission_denied")
    client.force_login(owner)
    deleted = post(client, "/online_order/delivery_zones/delete", {"id": zone_id})
    assert (deleted.status_code, deleted.json()) == (200, {"id": zone_id})
    assert get(client, "/online_order/delivery_zones").json()["rows"] == []
