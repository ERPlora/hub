"""The routes of Sales orders: each bound to its operation, with the errors of the envelope.

Requests go to business A's host (``HOST``, scope ``A``) with Django's sync test client, which sees the test's
transaction.
"""

import pytest
from live.ninja import ensure_api_parity

from apps.flow.tests.test_api import get, post
from apps.sales_order.api import router
from apps.sale.tests.conftest import make_user
from base.tests.routes import bound_routes, published_routes, spa_routes
from config.api import api

from .conftest import HOST, HUB_DB, A, lines, run

__all__ = ["make_user"]

ROUTES = {
    ("GET", "/sales_order/orders", "sales_order.order.list"),
    ("GET", "/sales_order/orders/detail", "sales_order.order.get"),
    ("GET", "/sales_order/customers", "sales_order.order.customers"),
    ("GET", "/sales_order/usual", "sales_order.order.usual"),
    ("GET", "/sales_order/catalog", "sales_order.order.catalog"),
    ("GET", "/sales_order/prices", "sales_order.order.prices"),
    ("POST", "/sales_order/orders", "sales_order.order.create"),
    ("POST", "/sales_order/orders/update", "sales_order.order.update"),
    ("POST", "/sales_order/orders/cancel", "sales_order.order.cancel"),
    ("POST", "/sales_order/orders/deliver", "sales_order.order.deliver"),
}


@pytest.fixture
def rep(client, make_user):
    client.force_login(make_user("marta", host=A.key, role="hub_employee"))
    return client


def test_each_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB
def test_openapi_matches_the_spa_route_map(client):
    assert published_routes(client, "sales_order.", HOST) == spa_routes("sales_order.") == ROUTES


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (get(client, "/sales_order/orders"), post(client, "/sales_order/orders", {})):
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"


@HUB_DB
def test_a_rep_takes_an_order_and_reads_it_back(rep, shop):
    made = post(rep, "/sales_order/orders", {"customer_id": str(shop.plaza.id), "lines": lines((shop.beer, 10))})
    assert made.status_code == 201
    number = made.json()["number"]

    listed = get(rep, "/sales_order/orders", status="pending")
    assert [row["number"] for row in listed.json()["rows"]] == [number]
    assert get(rep, "/sales_order/orders/detail", number=number).json()["taken_by_name"] == "marta"


@HUB_DB
def test_a_line_that_is_not_valid_is_a_422_under_its_field(rep, shop):
    response = post(rep, "/sales_order/orders", {"customer_id": str(shop.plaza.id), "lines": lines((shop.beer, 0))})
    assert response.status_code == 422
    assert list(response.json()["error"]["fields"]) == ["lines.0.boxes"]


@HUB_DB
def test_cancelling_an_invoiced_order_is_a_409(rep, shop, issuer, nothing_leaves):
    number = post(rep, "/sales_order/orders", {"customer_id": str(shop.arcos.id), "lines": lines((shop.beer, 1))}).json()["number"]
    assert post(rep, "/sales_order/orders/deliver", {"number": number, "payment": "cash"}).status_code == 200

    refused = post(rep, "/sales_order/orders/cancel", {"number": number})

    assert (refused.status_code, refused.json()["error"]["code"]) == (409, "sales_order.order_not_pending")


@HUB_DB
def test_the_customers_usual_products_and_catalog_are_read_over_http(rep, shop):
    assert get(rep, "/sales_order/customers").json()["total"] == 2
    assert get(rep, "/sales_order/usual", customer_id=str(shop.plaza.id)).json()["rows"] == []
    assert get(rep, "/sales_order/catalog", customer_id=str(shop.plaza.id)).json()["total"] == 4
    run("pricing.price_item.add", {"price_list_id": str(shop.price_list.id), "product": "CER-01", "price": 1490, "min_quantity": "10"})
    asked = {"product_ids": [str(shop.beer.id), str(shop.cola.id)], "boxes": ["12", "2"]}
    priced = get(rep, "/sales_order/prices", customer_id=str(shop.plaza.id), **asked)
    assert [(row["product_id"], row["price"]) for row in priced.json()["rows"]] == [(str(shop.beer.id), 1490), (str(shop.cola.id), 1440)]
