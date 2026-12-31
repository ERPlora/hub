"""The sale app's routes: each bound to its operation, and the main flows over HTTP.

Requests go to the business ``A``'s host (``HOST``) with Django's sync test client, which sees the test's
transaction.
"""

import json

import pytest
from live.context import system_context
from live.ninja import ensure_api_parity
from live.operations import UnknownOperation
from live.operations import get as get_operation

from apps.sale.api import router
from apps.sale.tests.conftest import DECLARED_STEP, HOST, HUB_DB, A, B, run
from base.tests.routes import bound_routes, spa_route_map
from config.api import api

ROUTES = {
    ("GET", "/sale/sales", "sale.sale.list"),
    ("GET", "/sale/sales/detail", "sale.sale.get"),
    ("GET", "/sale/sales/by_key", "sale.sale.by_idempotency_key"),
    ("GET", "/sale/sales/stats", "sale.sale.stats"),
    ("GET", "/sale/sales/today", "sale.sale.today"),
    ("GET", "/sale/sales/last_7_days", "sale.sale.last_7_days"),
    ("GET", "/sale/sales/by_staff", "sale.sale.by_staff"),
    ("GET", "/sale/sale_lines", "sale.sale_line.list"),
    ("POST", "/sale/sales", "sale.sale.complete"),
    ("POST", "/sale/sales/complete_over_limit", "sale.sale.complete_over_limit"),
    ("POST", "/sale/sales/void", "sale.sale.void"),
    ("POST", "/sale/sales/print", "sale.sale.print"),
    ("GET", "/sale/sales/pdf", "sale.sale.pdf"),
    ("POST", "/sale/sales/email", "sale.email.send"),
    ("GET", "/sale/sales/emails", "sale.email.list"),
    ("POST", "/sale/sales/refund", "sale.sale.refund"),
    ("POST", "/sale/sales/issue_documents", "sale.sale.issue_documents"),
    ("GET", "/sale/checkout/preview", "sale.checkout.preview"),
    ("GET", "/sale/checkout/steps", "sale.checkout.steps"),
    ("GET", "/sale/orders", "sale.order.list"),
    ("GET", "/sale/orders/detail", "sale.order.get"),
    ("POST", "/sale/orders", "sale.order.open"),
    ("POST", "/sale/orders/add_line", "sale.order.add_line"),
    ("POST", "/sale/orders/add_open_line", "sale.order.add_open_line"),
    ("POST", "/sale/orders/add_service_line", "sale.order.add_service_line"),
    ("POST", "/sale/orders/add_combo_line", "sale.order.add_combo_line"),
    ("POST", "/sale/orders/apply_voucher", "sale.order.apply_voucher"),
    ("POST", "/sale/orders/remove_voucher", "sale.order.remove_voucher"),
    ("POST", "/sale/orders/update_line", "sale.order.update_line"),
    ("POST", "/sale/orders/set_line_staff", "sale.order.set_line_staff"),
    ("POST", "/sale/orders/set_line_allergy", "sale.order.set_line_allergy"),
    ("POST", "/sale/orders/split_line", "sale.order.split_line"),
    ("POST", "/sale/orders/remove_line", "sale.order.remove_line"),
    ("POST", "/sale/orders/void_line", "sale.order.void_line"),
    ("POST", "/sale/orders/fire", "sale.order.fire"),
    ("POST", "/sale/orders/print_bill", "sale.order.print_bill"),
    ("POST", "/sale/orders/note_bill", "sale.order.note_bill"),
    ("POST", "/sale/orders/split", "sale.order.split"),
    ("POST", "/sale/orders/merge", "sale.order.merge"),
    ("POST", "/sale/orders/void", "sale.order.void"),
    ("POST", "/sale/orders/void_ordered", "sale.order.void_ordered"),
    ("POST", "/sale/orders/set_discount", "sale.order.set_discount"),
    (
        "POST",
        "/sale/orders/set_discount_over_limit",
        "sale.order.set_discount_over_limit",
    ),
    ("POST", "/sale/orders/set_line_discount", "sale.order.set_line_discount"),
    (
        "POST",
        "/sale/orders/set_line_discount_over_limit",
        "sale.order.set_line_discount_over_limit",
    ),
    ("POST", "/sale/orders/set_label", "sale.order.set_label"),
    ("POST", "/sale/orders/set_staff", "sale.order.set_staff"),
    ("POST", "/sale/orders/set_appointment", "sale.order.set_appointment"),
    ("GET", "/sale/sales/payment_methods", "sale.sale.payment_methods"),
    ("GET", "/sale/payment_methods", "sale.payment_method.list"),
    ("POST", "/sale/payment_methods", "sale.payment_method.create"),
    ("GET", "/sale/settings", "sale.settings.get"),
    ("POST", "/sale/settings", "sale.settings.update"),
    ("GET", "/sale/pos_settings", "sale.pos_settings.get"),
    ("GET", "/sale/letterhead", "sale.letterhead.get"),
    ("GET", "/sale/departments", "sale.department.list"),
    ("GET", "/sale/departments/detail", "sale.department.get"),
    ("POST", "/sale/departments", "sale.department.create"),
    ("POST", "/sale/departments/update", "sale.department.update"),
    ("POST", "/sale/departments/delete", "sale.department.delete"),
    ("GET", "/sale/quick_notes", "sale.quick_note.list"),
    ("GET", "/sale/quick_notes/detail", "sale.quick_note.get"),
    ("POST", "/sale/quick_notes", "sale.quick_note.create"),
    ("POST", "/sale/quick_notes/update", "sale.quick_note.update"),
    ("POST", "/sale/quick_notes/delete", "sale.quick_note.delete"),
    ("GET", "/sale/business_day", "sale.business_day.get"),
    ("GET", "/sale/refunds", "sale.refund.list"),
    ("GET", "/sale/refunds/options", "sale.refund.options"),
    ("GET", "/sale/refunds/by_key", "sale.refund.by_idempotency_key"),
    ("GET", "/sale/records/name", "sale.record.get"),
}


def get(client, path, host=HOST, **params):
    return client.get(f"/api{path}", params, HTTP_HOST=host)


def post(client, path, data, host=HOST, **headers):
    return client.post(
        f"/api{path}", json.dumps(data), content_type="application/json", HTTP_HOST=host, **headers
    )


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", role="hub_admin"))
    return client


@pytest.fixture
def employee_client(client, make_user):
    client.force_login(make_user("ana", role="hub_employee"))
    return client


def test_every_route_is_bound_to_its_operation():
    assert bound_routes(router) == ROUTES


def test_the_spas_route_map_names_every_sale_route():
    assert spa_route_map("sale.") == {(method, f"/api{path}", op) for method, path, op in ROUTES}


def test_no_sale_operation_republishes_the_tax_of_the_territory():
    # The territory's tax is Taxes' (``tax.settings.get``): every sale screen reads it there (TAX-F11).
    with pytest.raises(UnknownOperation):
        get_operation("sale.sale.tax_kind")


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


def test_what_only_the_system_runs_has_no_route():
    # Only the platform runs them: when Customers merges two cards or changes the customer of a check, when Invoicing issues a document, when
    # Invoicing's public page opens the ticket of a code, when Invoicing reads the sale it issues the document of or
    # the refund it issues the rectifying invoice of, when Invoicing names a refund.
    bound = {operation for _m, _p, operation in ROUTES}
    assert {
        "sale.customer.reassign",
        "sale.order.note_customer",
        "sale.sale.record_invoice",
        "sale.receipt_code.resolve",
        "sale.sale.invoice_source",
        "sale.refund.get",
        "sale.refund.invoice_source",
    }.isdisjoint(bound)


@HUB_DB
def test_an_employee_builds_and_charges_a_check_over_http(employee_client, product):
    product("Coffee", "COF", 150, "restaurant.drink")
    opened = post(
        employee_client,
        "/sale/orders",
        {"label": "Bar", "lines": [{"product": "COF", "quantity": "2"}]},
    )
    assert opened.status_code == 201
    order = opened.json()
    assert order["provisional_total"] == 300
    preview = get(employee_client, "/sale/checkout/preview", order_id=order["id"])
    assert preview.status_code == 200 and preview.json()["total"] == 300
    charged = post(
        employee_client,
        "/sale/sales",
        {
            "idempotency_key": "http-key-0001",
            "order_id": order["id"],
            "order_version": order["version"],
            "payments": [{"method": "cash", "tendered": 500}],
        },
    )
    assert charged.status_code == 201
    sale = charged.json()
    assert (sale["total"], sale["change_total"], sale["status"]) == (
        300,
        200,
        "completed",
    )
    listed = get(employee_client, "/sale/sales")
    assert listed.json()["total"] == 1
    assert (
        get(employee_client, "/sale/sales/detail", sale=sale["number"]).json()["id"]
        == sale["id"]
    )


@HUB_DB
def test_an_employee_does_not_void_but_reads_the_figures_of_her_sales(employee_client):
    assert (
        post(
            employee_client,
            "/sale/sales/void",
            {"sale": "20990101-0001", "reason": "x"},
        ).status_code
        == 403
    )
    response = get(employee_client, "/sale/sales/stats")
    assert response.status_code == 200
    assert response.json()["count"] == 0


@HUB_DB
def test_a_bad_payload_is_a_422_by_field(admin_client):
    response = post(admin_client, "/sale/sales", {"idempotency_key": "short"})
    assert response.status_code == 422
    assert "idempotency_key" in response.json()["error"]["fields"]


@HUB_DB
def test_an_added_amount_without_an_app_that_takes_it_is_a_409_over_http(employee_client, product):
    product("Coffee", "COF", 150, "restaurant.drink")
    refused = post(
        employee_client,
        "/sale/sales",
        {
            "idempotency_key": "http-extra-0003",
            "lines": [{"product": "COF"}],
            "payments": [{"method": "card", "extra": 100, "extra_label": "Tip"}],
        },
    )
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "sale.added_amount_not_accepted"
    assert get(employee_client, "/sale/sales").json()["total"] == 0


@HUB_DB
def test_whoever_charges_reads_the_steps_the_apps_on_add_to_the_charge_over_http(employee_client, a_step_at_the_charge):
    steps = get(employee_client, "/sale/checkout/steps")
    assert steps.status_code == 200, steps.json()
    assert steps.json() == {"steps": [DECLARED_STEP]}


@HUB_DB
def test_a_charge_takes_what_another_app_adds_to_a_tender_over_http(employee_client, product, a_step_at_the_charge):
    product("Coffee", "COF", 150, "restaurant.drink")
    tipped = {"method": "cash", "tendered": 500, "extra": 100, "extra_label": "Tip"}
    charged = post(
        employee_client,
        "/sale/sales",
        {"idempotency_key": "http-extra-0001", "lines": [{"product": "COF"}], "payments": [tipped]},
    )
    assert charged.status_code == 201, charged.json()
    sale = charged.json()
    assert (sale["total"], sale["tendered_total"], sale["change_total"]) == (150, 500, 250)
    assert [(p["amount"], p["extra"], p["extra_label"], p["change"]) for p in sale["payments"]] == [
        (150, 100, "Tip", 250)
    ]
    unnamed = post(
        employee_client,
        "/sale/sales",
        {
            "idempotency_key": "http-extra-0002",
            "lines": [{"product": "COF"}],
            "payments": [{"method": "cash", "extra": 100}],
        },
    )
    assert unnamed.status_code == 422
    assert "payments.0.extra_label" in unnamed.json()["error"]["fields"]


@HUB_DB
def test_a_refusal_is_the_error_envelope(admin_client, product):
    product("Gold", "GLD", 120000, "product.generic")
    response = post(
        admin_client,
        "/sale/sales",
        {
            "idempotency_key": "http-key-0001",
            "lines": [{"product": "GLD"}],
            "payments": [{"method": "cash", "tendered": 120000}],
        },
    )
    assert response.status_code == 409
    assert response.json()["error"]["code"] == "sale.cash_limit_exceeded"


@HUB_DB
def test_without_a_session_nothing_is_read(client):
    assert get(client, "/sale/sales").status_code == 401


# A link to a section or a quick note opens its window over the list: the screen reads it by its id when the page of
# the list does not show it. One deleted is not offered any more, as the list does not show it.
READS_BY_ID = [
    ("/sale/departments", {"name": "Fruit", "tax_category_key": "product.super_reduced"}, "sale.department_not_found"),
    ("/sale/quick_notes", {"text": "No salt"}, "sale.quick_note_not_found"),
]


@HUB_DB
@pytest.mark.parametrize(("path", "data", "missing"), READS_BY_ID)
def test_a_link_reads_a_section_or_a_quick_note_by_its_id_as_its_list_shows_it(admin_client, path, data, missing):
    created = post(admin_client, path, data).json()
    read = get(admin_client, f"{path}/detail", id=created["id"])
    assert (read.status_code, read.json()) == (200, get(admin_client, path).json()["rows"][0])
    post(admin_client, f"{path}/delete", {"id": created["id"]})
    gone = get(admin_client, f"{path}/detail", id=created["id"])
    assert (gone.status_code, gone.json()["error"]["code"]) == (404, missing)


@HUB_DB
@pytest.mark.parametrize(("path", "data", "missing"), READS_BY_ID)
def test_another_business_does_not_read_a_section_or_a_quick_note(client, make_user, hub_b, path, data, missing):
    client.force_login(make_user("boss", role="hub_admin"))
    created = post(client, path, data).json()
    client.force_login(make_user("eve", host=B.key, role="hub_admin"))
    read = get(client, f"{path}/detail", host=f"{B.key}.localhost", id=created["id"])
    assert (read.status_code, read.json()["error"]["code"]) == (404, missing)


@HUB_DB
def test_the_settings_over_http(admin_client):
    assert (
        post(admin_client, "/sale/settings", {"require_customer": True}).json()[
            "require_customer"
        ]
        is True
    )
    assert get(admin_client, "/sale/settings").json()["require_customer"] is True
    assert get(admin_client, "/sale/pos_settings").json()["require_customer"] is True


@HUB_DB
def test_an_employee_pays_a_line_with_a_voucher_over_http_and_an_exhausted_one_is_a_409(
    employee_client, customer
):
    from live.context import system_context
    from live.operations import get as operation

    from apps.sale.tests.conftest import A

    def svc(name, data):
        op = operation(name)
        return op(system_context(A), op.input.model_validate(data))

    haircut = svc(
        "service.service.create",
        {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"},
    )
    lucia = customer("Lucía Pérez")
    package = svc(
        "service.package.create",
        {"name": "Bono 1", "max_uses": 1, "items": [{"service_id": str(haircut.id)}]},
    )
    grant = svc(
        "service.grant.create",
        {"package_id": str(package.id), "customer_id": str(lucia.id)},
    )
    opened = post(employee_client, "/sale/orders", {"service_lines": [{"service_id": str(haircut.id)}]})
    assert opened.status_code == 201, opened.content
    order = opened.json()
    line = order["lines"][0]["id"]
    applied = post(
        employee_client,
        "/sale/orders/apply_voucher",
        {"order_id": order["id"], "line_id": line, "grant_id": str(grant.id)},
    )
    assert applied.status_code == 200, applied.content
    assert applied.json()["lines"][0]["paid_by_voucher"] is True
    other = post(employee_client, "/sale/orders", {"service_lines": [{"service_id": str(haircut.id)}]}).json()
    refused = post(
        employee_client,
        "/sale/orders/apply_voucher",
        {"order_id": other["id"], "line_id": other["lines"][0]["id"], "grant_id": str(grant.id)},
    )
    assert refused.status_code == 409
    assert refused.json()["error"]["code"] == "service.grant_no_uses_left"
    undone = post(
        employee_client,
        "/sale/orders/remove_voucher",
        {"order_id": order["id"], "line_id": line},
    )
    assert undone.status_code == 200 and undone.json()["lines"][0]["paid_by_voucher"] is False


@HUB_DB
def test_a_sold_out_article_is_a_409_over_http_and_the_check_stays_as_it_was(employee_client, product):
    # INVENTORY-F29 / SALE-F07: a new line of an article marked sold out is refused at every door.
    product("Croquettes", "CRQ", 650, "restaurant.food")
    product("Coffee", "COF", 150, "restaurant.drink")
    run("inventory.product.set_sold_out", {"product": "CRQ", "sold_out": True}, system_context(A))
    order = post(employee_client, "/sale/orders", {"label": "Bar", "lines": [{"product": "COF"}]}).json()
    refusals = [
        post(employee_client, "/sale/orders", {"label": "Bar", "lines": [{"product": "CRQ"}]}),
        post(employee_client, "/sale/orders/add_line", {"order_id": order["id"], "product": "CRQ"}),
        post(
            employee_client,
            "/sale/sales",
            {"idempotency_key": "http-sold-0001", "lines": [{"product": "CRQ"}], "payments": [{"method": "card"}]},
        ),
    ]
    assert [(r.status_code, r.json()["error"]["code"]) for r in refusals] == [(409, "sale.product_sold_out")] * 3
    assert refusals[0].json()["error"]["message"] == "“Croquettes” is sold out."
    spanish = post(
        employee_client, "/sale/orders/add_line", {"order_id": order["id"], "product": "CRQ"}, HTTP_ACCEPT_LANGUAGE="es"
    )
    assert spanish.json()["error"]["message"] == "«Croquettes» está agotado."
    check = get(employee_client, "/sale/orders/detail", order_id=order["id"]).json()
    assert [line["sku"] for line in check["lines"]] == ["COF"]


@HUB_DB
def test_a_record_is_read_by_its_name_over_http(admin_client):
    note = post(admin_client, "/sale/quick_notes", {"text": "No salt"}).json()
    named = get(admin_client, "/sale/records/name", quick_note_id=note["id"])
    assert (named.status_code, named.json()) == (200, {"name": "No salt"})
    assert get(admin_client, "/sale/records/name").status_code == 422
