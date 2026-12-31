"""The invoice app's routes: each bound to its operation, and the flows over HTTP.

Requests go to ``a.localhost`` (scope ``a``) with Django's sync test client, which sees the test's
transaction. Receiving the issuer from the SaaS (``invoice.issuer.sync``) has no route: only the system
calls it.
"""

import json

import pytest
from live.ninja import ensure_api_parity

from apps.invoice.api import router
from apps.invoice.models import InvoiceSeries
from apps.invoice.queries.series import born_series_values
from apps.invoice.tests.conftest import A, HUB_DB, ISSUER
from base.tests.routes import spa_routes
from config.api import api

ROUTES = {
    ("GET", "/invoice/invoices", "invoice.invoice.list"),
    ("GET", "/invoice/invoices/export", "invoice.invoice.export"),
    ("GET", "/invoice/revenue", "invoice.invoice.revenue"),
    ("GET", "/invoice/revenue/breakdown", "invoice.invoice.revenue_breakdown"),
    ("GET", "/invoice/invoices/detail", "invoice.invoice.get"),
    ("GET", "/invoice/invoices/by_source", "invoice.invoice.by_source"),
    ("GET", "/invoice/invoices/document", "invoice.invoice.document"),
    ("GET", "/invoice/invoices/pdf", "invoice.invoice.pdf"),
    ("GET", "/invoice/invoices/page", "invoice.invoice.page"),
    ("POST", "/invoice/invoices/print", "invoice.invoice.print"),
    ("GET", "/invoice/emails", "invoice.email.list"),
    ("GET", "/invoice/emails/copy", "invoice.email.copy"),
    ("POST", "/invoice/emails/send", "invoice.email.send"),
    ("GET", "/invoice/invoices/line_defaults", "invoice.invoice.line_defaults"),
    ("GET", "/invoice/invoices/category_rates", "invoice.invoice.category_rates"),
    ("GET", "/invoice/catalog_items", "invoice.catalog_item.search"),
    ("GET", "/invoice/quotes/line_defaults", "invoice.quote.line_defaults"),
    ("GET", "/invoice/quotes/category_rates", "invoice.quote.category_rates"),
    ("GET", "/invoice/quotes/catalog", "invoice.quote.catalog"),
    ("GET", "/invoice/quotes/issuer", "invoice.quote.issuer"),
    ("POST", "/invoice/invoices", "invoice.invoice.create"),
    ("POST", "/invoice/invoices/from_sale", "invoice.invoice.create_from_sale"),
    ("POST", "/invoice/invoices/substitute", "invoice.invoice.substitute"),
    ("POST", "/invoice/invoices/mark_paid", "invoice.invoice.mark_paid"),
    (
        "GET",
        "/invoice/invoices/rectification_preview",
        "invoice.invoice.rectification_preview",
    ),
    ("POST", "/invoice/invoices/rectify", "invoice.invoice.rectify"),
    (
        "POST",
        "/invoice/invoices/rectify_from_refund",
        "invoice.invoice.rectify_from_refund",
    ),
    (
        "POST",
        "/invoice/invoices/rectify_from_void",
        "invoice.invoice.rectify_from_void",
    ),
    ("GET", "/invoice/series", "invoice.series.list"),
    ("GET", "/invoice/series/peek_next", "invoice.series.peek_next"),
    ("GET", "/invoice/series/detail", "invoice.series.get"),
    ("GET", "/invoice/refunds/detail", "invoice.refund.get"),
    ("POST", "/invoice/series", "invoice.series.create"),
    ("POST", "/invoice/series/update", "invoice.series.update"),
    ("GET", "/invoice/numbering/status", "invoice.numbering.status"),
    ("GET", "/invoice/numbering/gaps", "invoice.numbering.gaps"),
    ("GET", "/invoice/numbering/allocations", "invoice.numbering.allocations"),
    ("GET", "/invoice/issuer", "invoice.issuer.get"),
    ("POST", "/invoice/issuer", "invoice.issuer.update"),
    ("POST", "/invoice/payment_details", "invoice.payment_details.update"),
    ("GET", "/invoice/quotes", "invoice.quote.list"),
    ("GET", "/invoice/quotes/detail", "invoice.quote.get"),
    ("POST", "/invoice/quotes", "invoice.quote.create"),
    ("POST", "/invoice/quotes/update", "invoice.quote.update"),
    ("POST", "/invoice/quotes/accept", "invoice.quote.accept"),
    ("POST", "/invoice/quotes/reject", "invoice.quote.reject"),
    ("POST", "/invoice/quotes/mark_sent", "invoice.quote.mark_sent"),
    ("POST", "/invoice/quotes/convert", "invoice.quote.convert"),
    ("GET", "/invoice/quotes/pdf", "invoice.quote.pdf"),
    ("GET", "/invoice/quotes/page", "invoice.quote.page"),
    ("GET", "/invoice/quote_emails", "invoice.quote_email.list"),
    ("GET", "/invoice/quote_emails/copy", "invoice.quote_email.copy"),
    ("POST", "/invoice/quote_emails/send", "invoice.quote_email.send"),
    ("GET", "/invoice/quote_numbering", "invoice.quote_numbering.get"),
    ("POST", "/invoice/quote_numbering", "invoice.quote_numbering.update"),
    ("GET", "/invoice/templates", "invoice.template.list"),
    ("GET", "/invoice/templates/detail", "invoice.template.get"),
    ("GET", "/invoice/records/name", "invoice.record.get"),
    ("POST", "/invoice/templates", "invoice.template.create"),
    ("POST", "/invoice/templates/update", "invoice.template.update"),
    ("POST", "/invoice/templates/delete", "invoice.template.delete"),
    ("POST", "/invoice/templates/logo", "invoice.template.logo_set"),
    ("POST", "/invoice/templates/logo/remove", "invoice.template.logo_remove"),
}
LINE = {"description": "Course", "quantity": "1", "unit_price": 10000, "tax_rate": "21"}
RECIPIENT = {
    "customer_name": "Talleres Pérez SL",
    "customer_tax_id": "B12345674",
    "customer_address": "Calle Luna 3",
}


def get(client, path, host=f"{A.key}.localhost", **params):
    return client.get(f"/api{path}", params, HTTP_HOST=host)


def post(client, path, data, host=f"{A.key}.localhost", **headers):
    return client.post(
        f"/api{path}",
        json.dumps(data),
        content_type="application/json",
        HTTP_HOST=host,
        **headers,
    )


@pytest.fixture
def admin_client(client, make_user):
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))
    return client


@pytest.fixture
def employee_client(client, make_user):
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


def test_the_spas_route_map_names_every_invoice_route():
    assert spa_routes("invoice.") == ROUTES


def test_the_api_keeps_parity():
    assert ensure_api_parity(api) == []


@HUB_DB  # the host gate reads the registry's row of the hub (base.middleware)
def test_the_openapi_describes_the_invoice_routes(client):
    paths = client.get("/api/openapi.json", HTTP_HOST=f"{A.key}.localhost").json()["paths"]
    served = {
        (method.upper(), path.removeprefix("/api"), op["operationId"])
        for path, methods in paths.items()
        for method, op in methods.items()
        if op["operationId"].startswith("invoice.")
    }
    assert served == ROUTES


# Authentication and permissions


@HUB_DB
def test_anonymous_gets_the_401_envelope(client):
    for response in (
        get(client, "/invoice/invoices"),
        post(client, "/invoice/invoices", {"lines": [LINE]}),
    ):
        assert response.status_code == 401
        assert response.json()["error"]["code"] == "unauthorized"


@HUB_DB
def test_the_owner_sets_up_the_issuer_and_issues_by_hand(admin_client):
    assert post(admin_client, "/invoice/issuer", ISSUER).status_code == 200
    created = post(admin_client, "/invoice/invoices", {"lines": [LINE], **RECIPIENT})
    assert created.status_code == 201
    body = created.json()
    assert (body["invoice_type"], body["total_amount"], body["status"]) == (
        "F1",
        12100,
        "issued",
    )
    listed = get(admin_client, "/invoice/invoices")
    assert (listed.status_code, listed.json()["total"]) == (200, 1)
    detail = get(admin_client, "/invoice/invoices/detail", number=body["number"])
    assert detail.json()["lines"][0]["description"] == "Course"
    document = get(admin_client, "/invoice/invoices/document", number=body["number"])
    assert body["number"] in document.json()["html"]
    # The rectification it would issue, read before issuing it (INVOICE-F08): nothing is written.
    seen = get(
        admin_client,
        "/invoice/invoices/rectification_preview",
        number=body["number"],
        reason="Wrong price",
    )
    assert seen.status_code == 200
    assert (seen.json()["original"]["number"], seen.json()["total_amount"]) == (body["number"], -12100)
    assert get(admin_client, "/invoice/invoices/detail", number=body["number"]).json()["status"] == "issued"


@HUB_DB
def test_an_employee_reads_issues_and_pays_but_neither_rectifies_nor_keeps_series(
    employee_client, make_user, client
):
    from apps.invoice.tests.conftest import run

    run("invoice.issuer.update", ISSUER)
    created = post(employee_client, "/invoice/invoices", {"lines": [LINE], **RECIPIENT})
    assert created.status_code == 201
    number = created.json()["number"]
    assert (
        post(employee_client, "/invoice/invoices/mark_paid", {"number": number}).json()[
            "status"
        ]
        == "paid"
    )
    preview = get(employee_client, "/invoice/invoices/rectification_preview", number=number, reason="x")
    assert (preview.status_code, preview.json()["error"]["code"]) == (403, "permission_denied")
    for path, data in (
        ("/invoice/invoices/rectify", {"number": number, "reason": "x"}),
        ("/invoice/series", {"code": "A", "invoice_type": "F1", "year": 2026}),
        ("/invoice/issuer", ISSUER),
        ("/invoice/payment_details", {"payment_method": "Cash"}),
    ):
        response = post(employee_client, path, data)
        assert (response.status_code, response.json()["error"]["code"]) == (
            403,
            "permission_denied",
        ), path


@HUB_DB
def test_an_employee_searches_the_catalog_for_a_document(employee_client):
    from live.context import system_context

    from apps.invoice.tests.conftest import run

    data = {"name": "Shampoo", "sku": "SHA", "price": 1210, "tax_category_key": "product.generic"}
    run("inventory.product.create", data, system_context(A))
    response = get(employee_client, "/invoice/catalog_items", search="sham", limit=5)
    assert response.status_code == 200
    answer = response.json()
    assert answer["sources"] == ["product", "service"]
    assert [(row["description"], row["unit_price"], row["tax_rate"]) for row in answer["rows"]] == [
        ("Shampoo", 1000, "21.00")
    ]


# The envelope


@HUB_DB
def test_a_422_says_the_field(admin_client):
    response = post(
        admin_client,
        "/invoice/invoices",
        {"lines": [{"description": "x", "quantity": "1", "unit_price": 1}]},
    )
    assert response.status_code == 422
    assert set(response.json()["error"]["fields"]) == {"lines.0.tax_rate"}


@HUB_DB
def test_a_refused_iban_says_so_under_its_field_in_the_requests_language(admin_client):
    wrong = {"payment_method": "Transferencia", "payment_iban": "ES91 2100 0418 4502 0005 1333"}
    response = post(admin_client, "/invoice/payment_details", wrong, HTTP_ACCEPT_LANGUAGE="es")
    assert response.status_code == 422
    assert response.json()["error"]["fields"] == {"payment_iban": "Ese IBAN no es válido."}
    saved = post(admin_client, "/invoice/payment_details", {**wrong, "payment_iban": "ES91 2100 0418 4502 0005 1332"})
    assert (saved.status_code, saved.json()["payment_iban"]) == (200, "ES91 2100 0418 4502 0005 1332")


@HUB_DB
def test_a_quote_is_made_read_and_answered_by_the_api_and_a_late_change_is_refused_in_spanish(employee_client):
    made = post(employee_client, "/invoice/quotes", {"customer_name": "Reformas Lema", "lines": [LINE]})
    assert made.status_code == 201
    number = made.json()["number"]
    assert (made.json()["status"], made.json()["total_amount"]) == ("draft", 12100)
    assert get(employee_client, "/invoice/quotes/detail", number=number).json()["id"] == made.json()["id"]
    assert get(employee_client, "/invoice/quotes").json()["total"] == 1
    sent = post(employee_client, "/invoice/quotes/mark_sent", {"number": number})
    assert (sent.status_code, sent.json()["status"]) == (200, "pending")
    again = post(employee_client, "/invoice/quotes/mark_sent", {"number": number}, HTTP_ACCEPT_LANGUAGE="es")
    assert (again.status_code, again.json()["error"]) == (
        409,
        {"code": "invoice.quote_not_draft", "message": "Este presupuesto ya no es un borrador."},
    )
    assert post(employee_client, "/invoice/quotes/accept", {"number": number}).json()["status"] == "accepted"
    late = post(employee_client, "/invoice/quotes/update", {"number": number, "notes": "x"}, HTTP_ACCEPT_LANGUAGE="es")
    assert late.status_code == 409
    assert late.json()["error"] == {
        "code": "invoice.quote_not_pending",
        "message": "Este presupuesto ya no se puede cambiar: solo se cambia mientras está en borrador o pendiente.",
    }
    numbering = post(employee_client, "/invoice/quote_numbering", {"prefix": "OF"})
    assert numbering.status_code == 403


@HUB_DB
def test_an_accepted_quote_is_downloaded_and_converted_by_the_api_and_a_second_time_is_refused_in_spanish(
    employee_client, issuer
):
    number = post(employee_client, "/invoice/quotes", {"customer_name": "Reformas Lema", "lines": [LINE]}).json()["number"]
    pdf = get(employee_client, "/invoice/quotes/pdf", number=number).json()
    assert (pdf["filename"], pdf["content_type"]) == (f"{number}.pdf", "application/pdf")
    post(employee_client, "/invoice/quotes/accept", {"number": number})
    customer = {k: RECIPIENT[k] for k in ("customer_tax_id", "customer_address")}
    converted = post(employee_client, "/invoice/quotes/convert", {"number": number, **customer})
    assert (converted.status_code, converted.json()["status"]) == (200, "invoiced")
    invoice = get(employee_client, "/invoice/invoices/detail", number=converted.json()["invoices"][0]["number"]).json()
    assert (invoice["quote"]["number"], invoice["total_amount"]) == (number, 12100)
    again = post(employee_client, "/invoice/quotes/convert", {"number": number, **customer}, HTTP_ACCEPT_LANGUAGE="es")
    assert again.status_code == 409
    assert again.json()["error"] == {
        "code": "invoice.quote_not_accepted",
        "message": "Solo se convierte en factura un presupuesto aceptado o facturado en parte. No se ha emitido nada.",
    }


@HUB_DB
def test_a_refused_tax_id_says_what_to_do_and_why_in_the_requests_language(admin_client):
    """hub#461 (INVOICE-F05): never «Invalid payload» on top nor «Enter a valid value.» under the NIF."""
    wrong = {
        "invoice_id": "018f0000-0000-7000-8000-000000000000",
        **RECIPIENT,
        "customer_tax_id": "B12345678",
    }

    english = post(admin_client, "/invoice/invoices/substitute", wrong)
    spanish = post(
        admin_client,
        "/invoice/invoices/substitute",
        wrong,
        HTTP_ACCEPT_LANGUAGE="es",
    )

    assert (english.status_code, spanish.status_code) == (422, 422)
    assert english.json()["error"] == {
        "code": "invalid_payload",
        "message": "Check the highlighted details.",
        "fields": {"customer_tax_id": "That tax ID is not valid."},
    }
    assert spanish.json()["error"] == {
        "code": "invalid_payload",
        "message": "Revisa los datos marcados.",
        "fields": {"customer_tax_id": "Ese NIF no es válido."},
    }


@HUB_DB
def test_a_series_code_of_another_shape_says_what_a_code_takes_in_the_requests_language(admin_client):
    """hub#872 (INVOICE-F12): «E2E-?» under the Code field says what a code takes, never «Enter a valid value.»."""
    wrong = {"code": "E2E-?", "name": "Online", "invoice_type": "F1", "year": 2026}

    english = post(admin_client, "/invoice/series", wrong)
    spanish = post(admin_client, "/invoice/series", wrong, HTTP_ACCEPT_LANGUAGE="es")

    assert (english.status_code, spanish.status_code) == (422, 422)
    assert english.json()["error"]["fields"] == {
        "code": "Use only letters without accents, digits, hyphens (-) and underscores (_), starting with a letter or "
        "a digit."
    }
    assert spanish.json()["error"]["fields"] == {
        "code": "Usa solo letras sin tilde, números, guiones (-) y guiones bajos (_), empezando por una letra o un "
        "número."
    }


@HUB_DB
def test_a_409_carries_its_domain_code_in_the_requests_language(admin_client):
    response = post(
        admin_client,
        "/invoice/invoices",
        {"lines": [LINE], **RECIPIENT},
        HTTP_ACCEPT_LANGUAGE="es",
    )
    assert response.status_code == 409
    error = response.json()["error"]
    assert error["code"] == "invoice.issuer_missing"
    assert error["message"].startswith("Configura el emisor")


@HUB_DB
def test_a_list_asks_for_at_most_a_hundred_rows(admin_client):
    response = get(admin_client, "/invoice/invoices", limit=101)
    assert (response.status_code, set(response.json()["error"]["fields"])) == (
        422,
        {"limit"},
    )


@HUB_DB
def test_the_issuer_reads_empty_before_it_is_set_up(employee_client):
    body = get(employee_client, "/invoice/issuer").json()
    assert (body["configured"], body["legal_name"]) == (False, "")


@HUB_DB
@pytest.mark.parametrize(
    ("language", "required"),
    [("en", "This field is required."), ("es", "Este campo es obligatorio.")],
)
def test_an_issuer_left_blank_says_each_field_is_required(admin_client, language, required):
    """INVOICE-F21: saving with no legal name, tax ID or address says so under each field, not a length rule."""
    blank = {**ISSUER, "legal_name": "", "tax_id": "", "address": ""}

    response = post(admin_client, "/invoice/issuer", blank, HTTP_ACCEPT_LANGUAGE=language)

    assert response.status_code == 422
    assert response.json()["error"]["fields"] == {
        "legal_name": required,
        "tax_id": required,
        "address": required,
    }


@HUB_DB
def test_the_series_search_finds_a_series_created_by_itself_by_the_name_it_shows_in_the_requests_language(
    admin_client,
):
    """INVOICE-F13: with the Hub in Spanish, «Facturas» in the Series search finds the row the list calls «Facturas»."""
    InvoiceSeries.objects.create(code="FACT", year=2026, **born_series_values("FACT", 2026))

    response = admin_client.get(
        "/api/invoice/series", {"search": "Facturas"}, HTTP_HOST=f"{A.key}.localhost", HTTP_ACCEPT_LANGUAGE="es"
    )

    assert response.status_code == 200
    body = response.json()
    assert (body["total"], [(row["code"], row["display_name"]) for row in body["rows"]]) == (1, [("FACT", "Facturas")])


@HUB_DB
def test_the_templates_are_kept_by_the_api_and_what_is_refused_says_so_in_spanish(admin_client):
    saved = post(admin_client, "/invoice/templates", {"name": "Reformas", "color": "#AA3300", "is_default": True})
    assert (saved.status_code, saved.json()["color"], saved.json()["is_default"]) == (201, "#aa3300", True)
    template_id = saved.json()["id"]
    changed = post(admin_client, "/invoice/templates/update", {"template_id": template_id, "name": "Obras"})
    assert (changed.status_code, changed.json()["name"], changed.json()["color"]) == (200, "Obras", "#aa3300")
    assert [row["name"] for row in get(admin_client, "/invoice/templates").json()["templates"]] == ["Obras"]
    assert get(admin_client, "/invoice/templates/detail", template_id=template_id).json()["name"] == "Obras"
    for path, data, status, fields in (
        ("/invoice/templates", {"name": "obras"}, 409, {"name": "Ya hay un modelo con ese nombre."}),
        ("/invoice/templates", {"name": "Reformas", "color": "rojo"}, 422, {"color": "Ese color no es válido."}),
        ("/invoice/templates", {"color": "#aa3300"}, 422, {"name": "Este campo es obligatorio."}),
        ("/invoice/templates/update", {"template_id": template_id, "name": " "}, 422, {"name": "Este campo es obligatorio."}),
    ):
        refused = post(admin_client, path, data, HTTP_ACCEPT_LANGUAGE="es")
        assert (refused.status_code, refused.json()["error"]["fields"]) == (status, fields)
    gone = post(admin_client, "/invoice/templates/delete", {"template_id": template_id})
    assert (gone.status_code, get(admin_client, "/invoice/templates").json()["templates"]) == (200, [])


@HUB_DB
def test_an_employee_reads_the_templates_but_may_not_make_or_change_one(employee_client):
    assert get(employee_client, "/invoice/templates").status_code == 200
    assert post(employee_client, "/invoice/templates", {"name": "Obras"}).status_code == 403
    some_template = {"template_id": "0190b5e2-7c4a-7d3e-9f10-2a3b4c5d6e7f", "name": "Obras"}
    assert post(employee_client, "/invoice/templates/update", some_template).status_code == 403
