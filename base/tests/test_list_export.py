"""Downloading a list (``base.list.export``): any list of an app, asked with the filters, the search and the order the
table has set, read whole with the permissions of whoever downloads it and written to an Excel, a PDF or a CSV with the
table's columns and headers. A column the person may not see never reaches the file, a text a spreadsheet would run
never runs, and a list longer than a download takes is refused saying so."""

import base64
import csv
import datetime as dt
import io
import json

import openpyxl
import pydantic
import pypdfium2
import pytest
from django.utils import translation
from live.context import OperationContext
from live.errors import InvalidPayload, PermissionDenied
from live.operations import get, registry

from apps.customer.models import Customer
from apps.inventory.models import Product
from base.models import Membership
from base.permissions import permissions_of_role
from base.queries import list_export
from base.tenancy.tests.business import HOST, HUB_DB, A, in_business_a
from base.tests.routes import assert_bound, spa_routes

__all__ = ["in_business_a"]

PRODUCTS = [
    {"key": "name", "label": "Nombre"},
    {"key": "price", "label": "Precio"},
    {"key": "cost", "label": "Coste"},
    {"key": "product_type", "label": "Tipo", "options": {"physical": "Físico", "service": "Servicio"}},
]
CUSTOMERS = [
    {"key": "name", "label": "Nombre"},
    {"key": "is_active", "label": "Activo"},
    {"key": "company_name", "label": "Empresa"},
]


def ctx_with(*permissions: str, language: str = "es") -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language=language)


def admin(language: str = "es") -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=permissions_of_role("hub_admin"), language=language)


def reader() -> OperationContext:
    """Whoever reads the customers and the products, with their costs, but may not export them: the common download."""
    return ctx_with("customer.view", "inventory.view_product", "base.view_costs")


def export(ctx: OperationContext | None = None, **data):
    """The download asked with ``data`` by ``ctx`` (``reader`` by default), in its language as a request is."""
    ctx = ctx or reader()
    op = get("base.list.export")
    asked = {"operation": "customer.customer.list", "format": "csv", "title": "Clientes", "columns": CUSTOMERS, **data}
    asked = {**asked, "columns": json.dumps(asked["columns"]), "params": json.dumps(asked.get("params", {}))}
    with translation.override(ctx.language):
        return op(ctx, op.input.model_validate(asked))


def content(answer) -> bytes:
    return base64.b64decode(answer.content_base64)


def csv_rows(answer) -> list[list[str]]:
    return list(csv.reader(io.StringIO(content(answer).decode("utf-8-sig"))))


def products() -> None:
    Product.objects.create(name="Caña", sku="CANA", price=180, cost=60)
    Product.objects.create(name="Corte", sku="CORTE", price=1500, cost=0, product_type="service")


# What it writes


@HUB_DB
def test_a_csv_is_the_whole_list_with_the_tables_columns_and_headers_and_its_values_in_words():
    products()
    answer = export(operation="inventory.product.list", title="Productos", columns=PRODUCTS, params={"sort": "name"})
    assert (answer.rows, answer.content_type) == (2, "text/csv")
    assert csv_rows(answer) == [
        ["Nombre", "Precio", "Coste", "Tipo"],
        ["Caña", "1.80", "0.60", "Físico"],
        ["Corte", "15.00", "0.00", "Servicio"],
    ]


@HUB_DB
def test_a_column_the_person_may_not_see_never_reaches_the_file_even_if_the_table_asks_for_it():
    products()
    answer = export(ctx_with("inventory.view_product"), operation="inventory.product.list", columns=PRODUCTS)
    assert csv_rows(answer)[0] == ["Nombre", "Precio", "Tipo"]


@HUB_DB
def test_a_column_that_is_no_field_of_its_rows_is_left_out_and_one_inside_a_field_is_reached_by_its_path():
    Customer.objects.create(name="Ana")
    columns = [*CUSTOMERS[:1], {"key": "nothing", "label": "Nada"}, {"key": "name.first", "label": "Dentro"}]
    assert csv_rows(export(columns=columns)) == [["Nombre", "Dentro"], ["Ana", ""]]


@HUB_DB
def test_a_yes_or_no_is_written_with_the_words_the_table_gives_true_and_false():
    Customer.objects.create(name="Ana", is_active=True)
    Customer.objects.create(name="Bea", is_active=False)
    state = {"key": "is_active", "label": "Estado", "options": {"true": "Activo", "false": "De baja"}}
    answer = export(columns=[CUSTOMERS[0], state], params={"sort": "name"})
    assert csv_rows(answer) == [["Nombre", "Estado"], ["Ana", "Activo"], ["Bea", "De baja"]]


@HUB_DB
def test_its_filters_its_search_and_its_order_are_the_tables():
    for name, active in (("Ana", True), ("Bea", False), ("Berta", False), ("Carla", False)):
        Customer.objects.create(name=name, is_active=active)
    params = {"is_active": False, "search": "e", "sort": "name", "descending": True, "limit": 1, "offset": 1}
    assert [row[0] for row in csv_rows(export(params=params))[1:]] == ["Berta", "Bea"]


@HUB_DB
def test_a_text_a_spreadsheet_would_run_never_runs():
    Customer.objects.create(name="=HYPERLINK(\"http://x\")", company_name="+1 sold")
    [_, row] = csv_rows(export())
    assert (row[0], row[2]) == ("'=HYPERLINK(\"http://x\")", "'+1 sold")
    book = openpyxl.load_workbook(io.BytesIO(content(export(format="xlsx"))))
    assert book.active["A2"].data_type == "s"


@HUB_DB
def test_an_excel_opens_with_its_title_as_its_sheet_and_its_amounts_as_figures_of_the_businesss_currency():
    products()
    answer = export(operation="inventory.product.list", title="Productos", columns=PRODUCTS, format="xlsx", params={"sort": "name"})
    assert answer.content_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    sheet = openpyxl.load_workbook(io.BytesIO(content(answer))).active
    assert sheet.title == "Productos"
    assert [cell.value for cell in sheet[2]] == ["Caña", 1.8, 0.6, "Físico"]
    assert "€" in sheet["B2"].number_format


@HUB_DB
def test_a_pdf_says_its_title_when_it_was_downloaded_and_its_filters_and_has_its_pages():
    for number in range(120):
        Customer.objects.create(name=f"Cliente {number:03}")
    answer = export(format="pdf", params={"search": "Cliente"}, shown=["Activo: Sí"])
    assert answer.content_type == "application/pdf"
    pdf = content(answer)
    assert pdf.startswith(b"%PDF")
    pages = [page.get_textpage().get_text_range() for page in pypdfium2.PdfDocument(pdf)]
    assert len(pages) > 1
    assert "Clientes" in pages[0] and "Activo: Sí" in pages[0] and "Buscar: «Cliente»" in pages[0]
    assert all("Nombre" in page for page in pages)


@HUB_DB
def test_the_files_name_is_the_lists_title_and_the_businesss_day():
    answer = export(title="Clientes: activos", format="xlsx")
    today = dt.datetime.now(dt.UTC).astimezone(list_export.business_zone()).date()
    assert answer.filename == f"Clientes- activos-{today.isoformat()}.xlsx"


@HUB_DB
def test_the_moments_go_on_the_businesss_clock():
    bought = dt.datetime(2026, 11, 3, 22, 30, tzinfo=dt.UTC)
    Customer.objects.create(name="Ana", last_purchase_at=bought)
    columns = [{"key": "last_purchase_at", "label": "Última compra"}]
    assert csv_rows(export(columns=columns))[1] == ["2026-11-03 23:30"]


@HUB_DB
def test_an_empty_cell_says_the_words_its_table_shows_for_no_value():
    # The tips to nobody and the tables of no zone came empty in the file where the screen says «Sin asignar».
    Customer.objects.create(name="Ana", company_name="")
    Customer.objects.create(name="Bea", company_name="Gil SL")
    columns = [
        {"key": "name", "label": "Nombre"},
        {"key": "company_name", "label": "Empresa", "options": {"": "Sin empresa"}},
        {"key": "last_purchase_at", "label": "Última compra", "options": {"": "Todavía ninguna"}},
        {"key": "tax_id", "label": "NIF"},
    ]
    assert csv_rows(export(columns=columns, params={"sort": "name"}))[1:] == [
        ["Ana", "Sin empresa", "Todavía ninguna", ""],
        ["Bea", "Gil SL", "Todavía ninguna", ""],
    ]


# A format its app writes itself


@HUB_DB
def test_a_format_the_lists_app_writes_itself_comes_from_its_own_export():
    products()
    answer = export(admin(), operation="inventory.product.list", title="Productos", columns=PRODUCTS)
    assert (answer.filename, answer.content_type) == ("inventario-productos.csv", "text/csv")
    assert content(answer).startswith("\ufeff".encode())
    assert content(answer).decode("utf-8-sig").splitlines()[0].startswith("Nombre;SKU;Precio;")
    excel = export(admin(), operation="inventory.product.list", title="Productos", columns=PRODUCTS, format="xlsx")
    assert excel.filename.startswith("Productos-")


@HUB_DB
def test_its_own_export_gets_the_lists_filters_it_takes_and_never_its_paging():
    Customer.objects.create(name="Ana", is_active=True)
    Customer.objects.create(name="Bea", is_active=False)
    params = {"is_active": False, "sort": "name", "descending": True, "limit": 1, "offset": 3}
    answer = export(admin(), params=params)
    assert answer.rows == 1
    assert [line.split(",")[0] for line in content(answer).decode("utf-8-sig").splitlines()[1:]] == ["Bea"]


@HUB_DB
def test_whoever_may_read_the_list_but_not_its_own_export_downloads_the_common_one():
    products()
    answer = export(ctx_with("inventory.view_product"), operation="inventory.product.list", title="Productos", columns=PRODUCTS)
    assert answer.filename.startswith("Productos-")
    assert csv_rows(answer)[0] == ["Nombre", "Precio", "Tipo"]
    with_export = ctx_with("inventory.view_product", "inventory.export_product")
    assert export(with_export, operation="inventory.product.list", columns=PRODUCTS).filename == "inventario-productos.csv"


@HUB_DB
def test_every_file_a_list_s_own_export_writes_is_named_in_the_language_of_whoever_downloads_it():
    # With the Hub in Spanish, Clientes, Registros and Aprobaciones downloaded «customers.csv», «attendance.csv» and
    # «approvals.csv»: the common download hands on the name its own export writes.
    def names(language: str) -> dict[str, str]:
        return {
            own: export(admin(language), operation=listed, format=file_format, columns=[{"key": "id", "label": "Id"}]).filename
            for (listed, file_format), own in list_export.own_exports().items()
        }

    english, spanish = names("en"), names("es")
    assert [own for own in english if english[own] == spanish[own]] == []
    assert (spanish["customer.customer.export"], english["customer.customer.export"]) == ("clientes.csv", "customers.csv")


def test_every_own_export_an_app_declares_is_a_read_of_a_list_it_downloads():
    declared = list_export.own_exports()
    assert declared[("inventory.product.list", "csv")] == "inventory.product.export"
    assert declared[("invoice.invoice.list", "xlsx")] == "invoice.invoice.export"
    for (listed, file_format), own in declared.items():
        assert list_export.list_reading.list_operation(listed) is not None, listed
        assert file_format in list_export.MOST
        assert registry[own].kind == "query" and registry[own].app_label == registry[listed].app_label, own


# What it refuses


@HUB_DB
@pytest.mark.parametrize("operation", ["customer.customer.get", "customer.customer.create", "nothing.at.all", "base.session.me", ""])
def test_only_a_list_is_downloaded_and_what_is_not_one_is_refused_without_saying_what_exists(operation):
    with pytest.raises(PermissionDenied) as refused:
        export(admin(), operation=operation)
    assert refused.value.code == "base.list_unknown"


@HUB_DB
def test_a_list_the_person_may_not_read_is_refused_as_its_own_read_refuses_it():
    with pytest.raises(PermissionDenied):
        export(ctx_with("inventory.view_product"))


@HUB_DB
def test_a_table_with_none_of_its_columns_in_the_list_downloads_nothing():
    with pytest.raises(InvalidPayload) as refused:
        export(columns=[{"key": "nothing", "label": "Nada"}])
    assert refused.value.code == "base.list_no_columns"


@HUB_DB
@pytest.mark.parametrize(("file_format", "most"), [("pdf", 2), ("xlsx", 3), ("csv", 3)])
def test_a_list_longer_than_its_format_takes_is_refused_saying_so(monkeypatch, file_format, most):
    monkeypatch.setattr(list_export, "MOST", {"pdf": 2, "xlsx": 3, "csv": 3})
    for number in range(most + 1):
        Customer.objects.create(name=f"Cliente {number}")
    with pytest.raises(InvalidPayload) as refused:
        export(format=file_format)
    assert refused.value.code == "base.list_too_long"
    assert f"{most}" in refused.value.message and "filtra" in refused.value.message
    Customer.objects.first().delete()
    assert export(format=file_format).rows == most


def test_the_most_rows_of_each_format_written_as_the_language_writes_a_figure():
    assert list_export.MOST == {"xlsx": 50_000, "csv": 50_000, "pdf": 2_000}
    with translation.override("es"):
        assert "más de 50.000 filas" in list_export._too_long("csv", "es")
        assert "más de 2.000 filas, el máximo de un PDF" in list_export._too_long("pdf", "es")
    with translation.override("en"):
        assert "more than 50,000 rows" in list_export._too_long("xlsx", "en")


# Its route


@HUB_DB
def test_the_route_answers_the_file_to_whoever_may_read_the_list(client, make_user):
    client.force_login(make_user("saas:2", host=A.key, role=Membership.Role.ADMIN))
    Customer.objects.create(name="Ana")
    query = {"operation": "customer.customer.list", "format": "csv", "title": "Clientes", "columns": json.dumps(CUSTOMERS)}
    response = client.get("/api/lists/export", query, HTTP_HOST=HOST)
    assert response.status_code == 200, response.content
    answer = response.json()
    assert (answer["rows"], answer["content_type"]) == (1, "text/csv")
    assert base64.b64decode(answer["content_base64"]).decode("utf-8-sig").splitlines()[1].startswith("Ana,")


def test_base_binds_the_download_as_a_read_and_the_spas_route_map_names_it():
    assert_bound("GET", "/lists/export", "base.list.export")
    assert spa_routes("base.list.") == {("GET", "/lists/export", "base.list.export")}


@HUB_DB
def test_the_params_and_the_columns_that_are_no_json_are_refused_by_field():
    op = get("base.list.export")
    asked = {"operation": "customer.customer.list", "format": "csv", "columns": "[{", "params": "nope"}
    with pytest.raises(pydantic.ValidationError) as refused:
        op.input.model_validate(asked)
    assert {error["loc"][0] for error in refused.value.errors()} == {"columns", "params"}


@HUB_DB
def test_a_table_without_a_title_downloads_as_a_list():
    answer = export(title="", format="xlsx")
    assert answer.filename.startswith("Lista-")


@HUB_DB
def test_a_column_without_a_header_keeps_its_place_with_an_empty_one():
    Customer.objects.create(name="Ana")
    assert csv_rows(export(columns=[{"key": "name", "label": ""}])) == [[""], ["Ana"]]
