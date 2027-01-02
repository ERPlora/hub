"""The routes of the catalogue of operations (``base/api_operations.py``), mounted on the hub's API."""

import uuid

import pytest
from django.utils import timezone

from base import access, api_operations
from base.models.access import TrustedDevice
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tests.routes import bound_routes, published_routes

__all__ = ["in_business_a"]

#: base/tests/test_api.py's map of the SPA's routes takes these too.
OPERATION_ROUTES = {
    ("GET", "/operations", "base.operation.index"),
    ("GET", "/operations/describe", "base.operation.describe"),
    ("GET", "/operations/find", "base.operation.find"),
    ("GET", "/operations/words", "base.operation.words"),
    ("GET", "/operations/name", "base.operation.name"),
    ("POST", "/operations/check", "base.operation.check"),
    ("GET", "/operations/reach", "base.operation.reach"),
    ("GET", "/operations/preview", "base.operation.preview"),
}


def test_its_routes_call_the_operations():
    assert bound_routes(api_operations.router) == OPERATION_ROUTES


@HUB_DB
def test_the_hub_s_api_publishes_them(client):
    assert published_routes(client, "base.operation.", HOST) == OPERATION_ROUTES


@HUB_DB
def test_an_employee_reads_the_index_and_several_contracts_and_a_stranger_nothing(client, make_user):
    describe = "/api/operations/describe?app=sale&operations=sale.sale.list&operations=sale.sale.get"
    assert client.get("/api/operations", HTTP_HOST=HOST).status_code in (401, 403)

    client.force_login(make_user("ana", host=A.key, role="hub_employee"))

    assert "\nsale: " in client.get("/api/operations", HTTP_HOST=HOST).json()["index"]
    assert set(client.get(describe, HTTP_HOST=HOST).json()["operations"]) == {"sale.sale.list", "sale.sale.get"}


@HUB_DB
def test_an_employee_finds_an_operation_by_its_words_and_a_stranger_nothing(client, make_user):
    find = "/api/operations/find?english=create new customer&spanish=crear cliente nuevo"
    assert client.get(find, HTTP_HOST=HOST).status_code in (401, 403)

    client.force_login(make_user("ana", host=A.key, role="hub_employee"))

    assert "customer.customer.create" in client.get(find, HTTP_HOST=HOST).json()["operations"]
    assert client.get("/api/operations/find?english=customer", HTTP_HOST=HOST).status_code == 422


DESCRIBE = "/api/operations/describe?app=sale&operations=sale.sale.list"


@HUB_DB
def test_the_browser_keeps_the_contracts_of_a_release_and_only_asks_whether_they_changed(client, make_user, settings):
    settings.APP_VERSION = "4da2a10"
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    first = client.get(DESCRIBE, HTTP_HOST=HOST)
    again = client.get(DESCRIBE, HTTP_HOST=HOST, HTTP_IF_NONE_MATCH=first["ETag"])

    assert (first.status_code, first["ETag"], first["Cache-Control"]) == (200, '"4da2a10"', "private, no-cache")
    assert "sale.sale.list" in first.json()["operations"]
    assert (again.status_code, again.content, again["ETag"], again["Cache-Control"]) == (
        304, b"", '"4da2a10"', "private, no-cache"
    )

    settings.APP_VERSION = "5eb3b21"
    assert client.get(DESCRIBE, HTTP_HOST=HOST, HTTP_IF_NONE_MATCH=first["ETag"]).status_code == 200


@HUB_DB
def test_what_is_refused_is_never_kept(client, make_user, settings):
    settings.APP_VERSION = "4da2a10"
    stranger = client.get(DESCRIBE, HTTP_HOST=HOST, HTTP_IF_NONE_MATCH='"4da2a10"')
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    missing = client.get("/api/operations/describe?app=nothing", HTTP_HOST=HOST, HTTP_IF_NONE_MATCH='"4da2a10"')

    assert stranger.status_code in (401, 403)
    assert missing.status_code == 404
    assert not stranger.has_header("ETag") and not missing.has_header("ETag")


@HUB_DB
@pytest.mark.parametrize("path", ["/api/operations", "/api/operations/find?english=sale&spanish=venta"])
def test_what_depends_on_the_business_or_the_role_is_never_kept_by_release(client, make_user, settings, path):
    settings.APP_VERSION = "4da2a10"
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get(path, HTTP_HOST=HOST, HTTP_IF_NONE_MATCH='"4da2a10"')
    assert response.status_code == 200
    assert not response.has_header("ETag")


@HUB_DB
def test_a_local_run_without_a_release_keeps_nothing(client, make_user, settings):
    settings.APP_VERSION = ""
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    response = client.get(DESCRIBE, HTTP_HOST=HOST, HTTP_IF_NONE_MATCH='""')
    assert response.status_code == 200
    assert not response.has_header("ETag")


@HUB_DB
def test_an_employee_reads_the_name_of_a_record_a_write_takes_over_http(client, make_user):
    from apps.online_order.models import DeliveryZone

    zone = DeliveryZone.objects.create(name="Centro")
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    asked = f"/api/operations/name?operation=online_order.delivery_zone.delete&datum=id&value={zone.id}"
    assert client.get(asked, HTTP_HOST=HOST).json() == {"name": "Centro"}
    beside = '/api/operations/name?operation=reservation.reservation.update&datum=table&value=4&beside={"zone":"Terraza"}'
    assert client.get(beside, HTTP_HOST=HOST).status_code == 200
    assert client.get("/api/operations/name?operation=online_order.delivery_zone.delete&datum=id", HTTP_HOST=HOST).status_code == 422


@HUB_DB
def test_what_a_write_would_refuse_is_asked_over_http_and_bad_data_are_an_answer(client, make_user):
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    asked = {"operation": "customer.tag.delete", "input": {"id": "0192f5a0-0000-7000-8000-000000000001"}}
    response = client.post("/api/operations/check", asked, content_type="application/json", HTTP_HOST=HOST)
    assert (response.status_code, response.json()["refused"]["code"]) == (200, "customer.tag_unavailable")


@HUB_DB
def test_an_employee_reads_what_their_role_reaches_and_a_stranger_nothing(client, make_user):
    assert client.get("/api/operations/reach", HTTP_HOST=HOST).status_code in (401, 403)

    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
    reach = client.get("/api/operations/reach", HTTP_HOST=HOST).json()

    assert reach["told"].startswith("You talk to the «Employee» of this business.")
    assert "base.role.create" in reach["denied"]


@HUB_DB
def test_an_owner_reads_what_a_dangerous_write_will_do_over_http_and_why_it_cannot_be_read(client, make_user):
    device = TrustedDevice.objects.create(token_digest=access.token_digest("till"), last_entry_at=timezone.now())
    client.force_login(make_user("ana", host=A.key, role="hub_owner"))
    asked = '/api/operations/preview?operation=base.device.remove&input={"id":"%s"}'

    previewed = client.get(asked % device.pk, HTTP_HOST=HOST).json()
    missing = client.get(asked % uuid.uuid4(), HTTP_HOST=HOST)

    assert [field["name"] for field in previewed["preview"]] == ["last_used_at"]
    assert (missing.status_code, missing.json()["error"]["message"]) == (
        409,
        "That device is no longer registered here. Refresh the list.",
    )
