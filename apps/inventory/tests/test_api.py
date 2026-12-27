"""The inventory app's routes: each bound to its operation, and the whole app over HTTP.

Requests go to business A's host (``HOST``, its own database) with Django's sync test client, which sees the test's
transaction. No path parameters: a product or a category travels in the input (query string on GET,
body on POST), by its id or by its SKU or name.
"""

import uuid

import pytest
from live.ninja import ensure_api_parity

from apps.flow.tests.test_api import get, post
from apps.inventory.api import router
from apps.inventory.tests.test_product_image import IMAGE_ROUTES
from apps.tax.models import TaxCategory
from base.tests.routes import spa_routes
from config.api import api

from .conftest import A, B, HUB_DB

ROUTES = {
    ("GET", "/inventory/products", "inventory.product.list"),
    ("GET", "/inventory/products/detail", "inventory.product.get"),
    ("GET", "/inventory/products/for_sale", "inventory.product.list_for_sale"),
    ("GET", "/inventory/products/low_stock", "inventory.product.list_low_stock"),
    ("GET", "/inventory/products/export", "inventory.product.export"),
    ("POST", "/inventory/products", "inventory.product.create"),
    ("POST", "/inventory/products/bulk_create", "inventory.product.bulk_create"),
    ("POST", "/inventory/products/update", "inventory.product.update"),
    ("POST", "/inventory/products/delete", "inventory.product.delete"),
    ("POST", "/inventory/products/sold_out", "inventory.product.set_sold_out"),
    ("POST", "/inventory/products/print_label", "inventory.product.print_label"),
    ("GET", "/inventory/product_categories", "inventory.product_category.list"),
    ("POST", "/inventory/product_categories/add", "inventory.product_category.add"),
    ("POST", "/inventory/product_categories/remove", "inventory.product_category.remove"),
    ("GET", "/inventory/categories", "inventory.category.list"),
    ("GET", "/inventory/categories/detail", "inventory.category.get"),
    ("GET", "/inventory/categories/export", "inventory.category.export"),
    ("POST", "/inventory/categories", "inventory.category.create"),
    ("POST", "/inventory/categories/bulk_create", "inventory.category.bulk_create"),
    ("POST", "/inventory/categories/update", "inventory.category.update"),
    ("POST", "/inventory/categories/delete", "inventory.category.delete"),
    ("POST", "/inventory/categories/reorder", "inventory.category.reorder"),
    ("GET", "/inventory/movements", "inventory.movement.list"),
    ("GET", "/inventory/stock/summary", "inventory.stock.get_summary"),
    ("POST", "/inventory/stock/receive", "inventory.stock.receive"),
    ("POST", "/inventory/stock/count", "inventory.stock.count"),
    ("POST", "/inventory/stock/write_off", "inventory.stock.write_off"),
    ("GET", "/inventory/units", "inventory.unit.list"),
    ("GET", "/inventory/config", "inventory.config.get"),
    ("POST", "/inventory/config", "inventory.config.update"),
} | IMAGE_ROUTES
TAX = "test.general"


@pytest.fixture
def tax(db):
    return TaxCategory.objects.create(key=TAX, name="General")


@pytest.fixture
def admin_client(client, make_user, tax):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    return client


@pytest.fixture
def employee_client(client, make_user, tax):
    client.force_login(make_user("ana", host=A.key, role="hub_employee"))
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


def test_the_reactions_to_sales_have_no_route():
    bound = {operation for _, _, operation in ROUTES}
    assert not bound & {"inventory.stock.apply_sale", "inventory.stock.restore_sale", "inventory.stock.restore_refund"}


def test_restoring_a_deleted_product_has_no_route():
    # Only the platform restores a product: its one door is the recovery from a separate copy (BASE-F114, INVENTORY-F34).
    bound = {operation for _, _, operation in ROUTES}
    assert "inventory.product.restore" not in bound


def test_recovering_a_deleted_category_has_no_route():
    # Only the platform recovers a category, from a separate copy (BASE-F114, INVENTORY-F07).
    bound = {operation for _, _, operation in ROUTES}
    assert "inventory.category.recover" not in bound


def test_recovering_a_product_no_longer_held_has_no_route():
    # Only the platform makes again a product the business no longer holds, from a separate copy (BASE-F114).
    bound = {operation for _, _, operation in ROUTES}
    assert "inventory.product.recover" not in bound


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


def test_the_spas_route_map_names_every_inventory_route():
    assert spa_routes("inventory.") == ROUTES


# Authentication and permissions


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (get(client, "/inventory/products"), post(client, "/inventory/products", {"name": "x"})):
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"


@HUB_DB
def test_an_employee_reads_but_does_not_write(employee_client):
    for path in ("/inventory/products", "/inventory/categories", "/inventory/movements", "/inventory/stock/summary"):
        assert get(employee_client, path).status_code == 200, path
    for response in (
        get(employee_client, "/inventory/config"),
        get(employee_client, "/inventory/products/export"),
        post(employee_client, "/inventory/products", {"name": "x", "sku": "X", "price": 1, "tax_category_key": TAX}),
        post(employee_client, "/inventory/stock/count", {"product": "x", "stock": 1, "reason": "count"}),
        post(employee_client, "/inventory/products/sold_out", {"product": "x", "sold_out": True}),
        post(employee_client, "/inventory/categories/reorder", {"categories": [{"category": "Drinks"}]}),
    ):
        assert response.status_code == 403
        assert response.json()["error"]["code"] == "permission_denied"


@HUB_DB
def test_a_role_on_a_is_no_role_on_b(admin_client, hub_b):
    assert get(admin_client, "/inventory/products", host=f"{B.key}.localhost").status_code == 403


# Validation and refusals


@HUB_DB
def test_an_invalid_product_is_422_per_field(admin_client):
    response = post(admin_client, "/inventory/products", {"name": "", "sku": "X", "price": -1, "tax_category_key": TAX, "unit": "lb"})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "invalid_payload"
    assert set(error["fields"]) == {"name", "price", "unit"}


@HUB_DB
def test_an_edit_refuses_a_weight_per_box_of_zero_under_its_field_and_keeps_the_one_it_had(admin_client):
    """A zero in «Approximate weight per box (kg)» is a refusal under the field, never the weight removed; null removes it."""
    loin = post(admin_client, "/inventory/products", {"name": "Pork loin", "sku": "LOM", "price": 900, "tax_category_key": TAX, "unit": "kg", "box_weight": "5"})
    assert loin.status_code == 201, loin.content

    for weight in ("0", "0.000"):
        response = post(admin_client, "/inventory/products/update", {"id": loin.json()["id"], "box_weight": weight})
        assert (response.status_code, set(response.json()["error"]["fields"])) == (422, {"box_weight"})
    assert get(admin_client, "/inventory/products/detail", product="LOM").json()["box_weight"] == "5.000"

    emptied = post(admin_client, "/inventory/products/update", {"id": loin.json()["id"], "box_weight": None})
    assert (emptied.status_code, emptied.json()["box_weight"]) == (200, None)


@HUB_DB
def test_the_sku_is_not_editable(admin_client):
    response = post(admin_client, "/inventory/products/update", {"product": "X", "sku": "NEW"})
    assert (response.status_code, set(response.json()["error"]["fields"])) == (422, {"sku"})


@HUB_DB
def test_a_limit_over_100_is_422(admin_client):
    response = get(admin_client, "/inventory/products", limit=101)
    assert (response.status_code, set(response.json()["error"]["fields"])) == (422, {"limit"})


@HUB_DB
def test_a_domain_refusal_is_a_409_with_its_code_and_field(admin_client):
    product = {"name": "Coffee", "sku": "CAF", "price": 150, "tax_category_key": TAX}
    assert post(admin_client, "/inventory/products", product).status_code == 201
    response = post(admin_client, "/inventory/products", product)
    assert response.status_code == 409
    assert response.json()["error"] == {
        "code": "inventory.sku_taken",
        "message": "That SKU already exists in the catalog.",
        "fields": {"sku": "That SKU already exists in the catalog."},
    }


@HUB_DB
def test_a_missing_product_is_404_and_a_product_not_named_is_422(admin_client):
    missing = get(admin_client, "/inventory/products/detail", id=str(uuid.uuid7()))
    assert (missing.status_code, missing.json()["error"]["code"]) == (404, "not_found")
    unnamed = get(admin_client, "/inventory/products/detail")
    assert unnamed.status_code == 422


@HUB_DB
def test_a_link_reads_a_category_by_its_id_as_its_list_shows_it(admin_client):
    drinks = post(admin_client, "/inventory/categories", {"name": "Drinks"}).json()
    read = get(admin_client, "/inventory/categories/detail", id=drinks["id"])
    assert (read.status_code, read.json()) == (200, get(admin_client, "/inventory/categories").json()["rows"][0])
    missing = get(admin_client, "/inventory/categories/detail", id=str(uuid.uuid7()))
    assert (missing.status_code, missing.json()["error"]["code"]) == (404, "not_found")


@HUB_DB
def test_another_business_does_not_read_a_category(client, make_user, tax, hub_b):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    drinks = post(client, "/inventory/categories", {"name": "Drinks"}).json()
    client.force_login(make_user("eve", host=B.key, role="hub_admin"))
    read = get(client, "/inventory/categories/detail", host=f"{B.key}.localhost", id=drinks["id"])
    assert (read.status_code, read.json()["error"]["code"]) == (404, "not_found")


@HUB_DB
def test_a_sold_out_article_leaves_what_the_till_asks_for_until_it_is_back_on_sale(admin_client):
    product = {"name": "Croquettes", "sku": "CRO", "price": 150, "tax_category_key": TAX}
    assert post(admin_client, "/inventory/products", product).status_code == 201

    marked = post(admin_client, "/inventory/products/sold_out", {"product": "croquettes", "sold_out": True})

    assert (marked.status_code, marked.json()["is_sold_out"], marked.json()["is_active"]) == (200, True, True)
    # What the till asks for (SALE-F01): the products on sale.
    assert get(admin_client, "/inventory/products", is_active="true").json()["total"] == 0
    assert get(admin_client, "/inventory/products", status="sold_out").json()["total"] == 1
    back = post(admin_client, "/inventory/products/sold_out", {"product": "CRO", "sold_out": False})
    assert (back.status_code, back.json()["is_sold_out"]) == (200, False)
    assert get(admin_client, "/inventory/products", is_active="true").json()["total"] == 1


@HUB_DB
def test_inventory_f25_the_label_is_asked_for_over_http_and_lands_in_the_print_queue(admin_client):
    from apps.printing.models import PrintJob

    product = {"name": "Croquettes", "sku": "CRO", "price": 150, "tax_category_key": TAX}
    assert post(admin_client, "/inventory/products", product).status_code == 201

    printed = post(admin_client, "/inventory/products/print_label", {"product": "CRO"})

    assert (printed.status_code, printed.json()["printer_name"]) == (200, None)
    job = PrintJob.objects.get(pk=printed.json()["job_id"])
    assert (job.document_type, job.document["barcode"]) == ("barcode_label", "CRO")
    assert post(admin_client, "/inventory/products/print_label", {}).status_code == 422


@HUB_DB
def test_marking_sold_out_without_saying_which_is_422(admin_client):
    assert post(admin_client, "/inventory/products/sold_out", {"product": "CRO"}).status_code == 422
    assert post(admin_client, "/inventory/products/sold_out", {"sold_out": True}).status_code == 422


# Reordering the till's strip (INVENTORY-F37)


@HUB_DB
def test_inventory_f37_the_categories_are_reordered_over_http(admin_client):
    drinks = post(admin_client, "/inventory/categories", {"name": "Drinks"}).json()
    wines = post(admin_client, "/inventory/categories", {"name": "Wines"}).json()

    saved = post(
        admin_client, "/inventory/categories/reorder", {"categories": [{"id": wines["id"]}, {"id": drinks["id"]}]}
    )

    assert saved.status_code == 200
    assert [row["name"] for row in saved.json()["categories"]] == ["Wines", "Drinks"]
    assert [row["order"] for row in saved.json()["categories"]] == [0, 1]
    # The strip the till reads comes back in the new order.
    listed = get(admin_client, "/inventory/categories", sort="order").json()["rows"]
    assert [row["name"] for row in listed] == ["Wines", "Drinks"]


@HUB_DB
def test_reordering_a_stale_strip_is_a_409_with_its_code_and_message(admin_client):
    drinks = post(admin_client, "/inventory/categories", {"name": "Drinks"}).json()
    wines = post(admin_client, "/inventory/categories", {"name": "Wines"}).json()
    post(admin_client, "/inventory/categories", {"name": "Food"})

    stale = post(
        admin_client, "/inventory/categories/reorder", {"categories": [{"id": drinks["id"]}, {"id": wines["id"]}]}
    )

    assert stale.status_code == 409
    assert stale.json()["error"] == {
        "code": "inventory.category_reorder_mismatch",
        "message": "The categories changed while you were ordering them: review the order and save again.",
    }


@HUB_DB
def test_reordering_an_empty_strip_is_422(admin_client):
    assert post(admin_client, "/inventory/categories/reorder", {"categories": []}).status_code == 422


# The whole app over HTTP


@HUB_DB
def test_round_trip(admin_client):
    drinks = post(admin_client, "/inventory/categories", {"name": "Drinks"})
    assert drinks.status_code == 201
    created = post(
        admin_client,
        "/inventory/products",
        {"name": "Coffee", "sku": "CAF", "price": 150, "tax_category_key": TAX, "initial_stock": "10", "category_ids": [drinks.json()["id"]]},
    )
    assert created.status_code == 201
    coffee = created.json()
    assert (coffee["stock"], coffee["category_ids"], coffee["needs_tax_setup"]) == ("10.000", [drinks.json()["id"]], False)

    page = get(admin_client, "/inventory/products", search="caf").json()
    assert ([row["id"] for row in page["rows"]], page["total"]) == ([coffee["id"]], 1)
    assert get(admin_client, "/inventory/products/detail", product="caf").json()["id"] == coffee["id"]

    updated = post(admin_client, "/inventory/products/update", {"product": "Coffee", "price": 180})
    assert (updated.status_code, updated.json()["price"]) == (200, 180)

    received = post(admin_client, "/inventory/stock/receive", {"items": [{"product": "CAF", "qty": "5", "unit_cost": 90}], "reference": "ALB-1"})
    assert (received.status_code, received.json()["rows"][0]["stock"]) == (200, "15.000")
    counted = post(admin_client, "/inventory/stock/count", {"product_id": coffee["id"], "stock": "12", "reason": "weekly count"})
    assert counted.json()["stock"] == "12.000"
    written_off = post(admin_client, "/inventory/stock/write_off", {"product": "coffee", "qty": "2", "reason": "spilled"})
    assert written_off.json()["stock"] == "10.000"

    movements = get(admin_client, "/inventory/movements", product_id=coffee["id"]).json()
    assert [row["movement_type"] for row in movements["rows"]] == ["write_off", "count", "reception", "initial"]
    summary = get(admin_client, "/inventory/stock/summary").json()
    assert (summary["active_products"], summary["products_in_stock"]) == (1, 1)
    assert get(admin_client, "/inventory/products/for_sale").json()["rows"][0]["price"] == 180
    assert get(admin_client, "/inventory/products/low_stock").json()["total"] == 1  # 10 <= 10
    assert get(admin_client, "/inventory/units").json()["total"] == 8

    export = get(admin_client, "/inventory/products/export").json()
    assert export["filename"] == "inventory-products.csv" and "CAF" in export["content"]
    assert "Drinks" in get(admin_client, "/inventory/categories/export").json()["content"]

    link = {"product": "CAF", "category": "drinks"}
    assert post(admin_client, "/inventory/product_categories/remove", link).json()["changed"] is True
    assert post(admin_client, "/inventory/product_categories/add", link).json()["changed"] is True
    assert get(admin_client, "/inventory/product_categories").json()["total"] == 1

    wines = post(admin_client, "/inventory/categories", {"name": "Wines"}).json()
    # Repeated `ids`, as the SDK sends a list in a query string.
    asked = get(admin_client, "/inventory/categories", ids=[wines["id"], drinks.json()["id"]]).json()
    assert [row["name"] for row in asked["rows"]] == ["Drinks", "Wines"]
    assert get(admin_client, "/inventory/categories", ids=[wines["id"]]).json()["total"] == 1

    category = post(admin_client, "/inventory/categories/update", {"category": "Drinks", "color": "#ff0000"})
    assert category.json()["color"] == "#ff0000"
    assert get(admin_client, "/inventory/categories").json()["rows"][0]["product_count"] == 1

    imported = post(admin_client, "/inventory/products/bulk_create", {"rows": [{"line": 2, "name": "Tea", "sku": "TEA", "price": "1,20", "tax_category_key": TAX}]})
    assert (imported.status_code, imported.json()["created"]) == (200, 1)
    categories = post(admin_client, "/inventory/categories/bulk_create", {"rows": [{"line": 2, "name": "Food"}, {"line": 3, "name": "drinks"}]})
    assert (categories.json()["created"], categories.json()["skipped"]) == (1, 1)

    assert get(admin_client, "/inventory/config").json()["track_stock"] is True
    assert post(admin_client, "/inventory/config", {"allow_sell_without_stock": True}).json()["allow_sell_without_stock"] is True

    assert post(admin_client, "/inventory/categories/delete", {"category": "Drinks"}).status_code == 200
    deleted = post(admin_client, "/inventory/products/delete", {"product": "CAF"})
    assert (deleted.status_code, deleted.json()) == (200, {"id": coffee["id"]})
    assert get(admin_client, "/inventory/products/detail", id=coffee["id"]).status_code == 404


@HUB_DB
@pytest.mark.parametrize(
    ("language", "words"),
    [
        ("en", "Use only lowercase letters without accents and digits, with a single hyphen (-) between words (for example "
         "wines-and-beers)."),
        ("es", "Usa solo minúsculas sin tilde y números, con un solo guion (-) entre palabras (por ejemplo, "
         "vinos-y-cervezas)."),
    ],
)
@pytest.mark.parametrize("slug", ["Vinos y cervezas", "vinos--cervezas", "vinos-"])
def test_a_slug_of_another_shape_says_what_a_slug_takes(admin_client, slug, language, words):
    """hub#4976 (INVENTORY-F06): never «Enter a valid value.» under the Slug."""
    wrong = {"name": "Vinos y cervezas", "slug": slug}
    response = post(admin_client, "/inventory/categories", wrong, HTTP_ACCEPT_LANGUAGE=language)
    assert (response.status_code, response.json()["error"]["fields"]) == (422, {"slug": words})
