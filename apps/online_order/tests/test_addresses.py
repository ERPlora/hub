"""The business's public addresses of Online orders: the one to order ahead and each table's page, on the host the
request came by, or on the hub's public address without a request."""

from dataclasses import replace

from django.conf import settings
from django.test import RequestFactory

from apps.online_order.queries.addresses import page_url, pickup_url

from .conftest import HOST, A, B, ctx_for


def reached(ctx):
    return replace(ctx, request=RequestFactory().get("/online_order/settings", HTTP_HOST=HOST))


def test_the_order_ahead_address_is_on_the_host_the_request_came_by():
    assert pickup_url(reached(ctx_for())) == f"http://{HOST}/p/{A.key}/order"


def test_without_a_request_it_is_on_the_hub_s_public_address():
    assert pickup_url(ctx_for(scope=B)) == f"https://{B.key}.{settings.HUB_BASE_DOMAIN}/p/{B.key}/order"


def test_a_table_s_page_is_the_order_ahead_address_with_its_code():
    assert page_url(reached(ctx_for()), "k3y") == f"http://{HOST}/p/{A.key}/order/k3y"
