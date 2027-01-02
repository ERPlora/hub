"""The data a block reads: each source is the list of its app, called by its name with the context of whoever asks,
page after page up to the whole filtered set, as a CSV with the columns that person sees, the amounts in units of
their currency and the moments on the business's clock. Too much data is refused before anything is calculated."""

import dataclasses
import datetime as dt
import types
from importlib import import_module
from pathlib import Path

import pytest
from django.apps import apps as installed
from django.conf import settings
from django.utils import timezone
from live.context import system_context
from live.meta import LiveAppConfig, declared_permissions
from live.operations import Operation, registry
from live.screens import used
from ninja import Schema

from apps.customer.models import Customer
from apps.inventory.models import Product
from apps.reports import sources
from apps.reports.schemas import SourceIn
from base import activation
from base.business import business_zone
from base.models.activation import AppActivation

from .conftest import HUB_DB, WHOLE_TIME, A, ctx_for, ctx_with, read, run, table

pytestmark = HUB_DB


def turn_off(label: str) -> None:
    assert AppActivation.objects.filter(host=A.key, app=label).update(state="off", chosen=False) == 1
    activation.forget(A.key)


# Which sources a person may use


def test_an_admin_with_every_app_on_has_every_source():
    assert [source.key for source in sources.available(ctx_for("hub_admin"))] == [
        "sales",
        "sale_lines",
        "products",
        "customers",
        "invoices",
        "cash_sessions",
    ]


def test_a_person_has_only_the_sources_whose_list_they_may_read():
    ctx = ctx_with("inventory.view_product", "customer.view")
    assert [source.key for source in sources.available(ctx)] == ["products", "customers"]


def test_whoever_reads_the_sales_reads_their_lines_too():
    assert [source.key for source in sources.available(ctx_with("sale.view_sale"))] == ["sales", "sale_lines"]


def test_the_source_of_an_app_turned_off_is_not_offered():
    turn_off("customer")
    assert "customers" not in [source.key for source in sources.available(ctx_for("hub_admin"))]


# Reading a source


def test_a_source_is_its_list_whole_as_a_csv_with_amounts_in_units_and_moments_on_the_businesss_clock():
    bought = dt.datetime(2026, 11, 3, 22, 30, tzinfo=dt.UTC)
    Customer.objects.create(name="Ana García", total_spent=1550, total_purchases=3, last_purchase_at=bought)
    data = read("customers")
    [row] = table(data)
    assert (data.key, data.rows) == ("customers", 1)
    assert (row["name"], row["total_spent"], row["total_purchases"]) == ("Ana García", "15.50", "3")
    assert row["last_purchase_at"] == timezone.localtime(bought, business_zone()).replace(tzinfo=None).isoformat()


def test_moments_of_summer_and_winter_go_on_the_businesss_clock_with_no_offset_so_pandas_reads_them_as_dates():
    """Madrid, the deployment's zone for a business without its own: 22:30 UTC is 00:30 the next day in summer and
    23:30 in winter. With their offsets (+02:00 and +01:00) mixed in a column, pandas would leave it as text."""
    Customer.objects.create(name="Summer", last_purchase_at=dt.datetime(2026, 6, 30, 22, 30, tzinfo=dt.UTC))
    Customer.objects.create(name="Winter", last_purchase_at=dt.datetime(2026, 11, 3, 22, 30, tzinfo=dt.UTC))
    assert [row["last_purchase_at"] for row in table(read("customers"))] == ["2026-07-01T00:30:00", "2026-11-03T23:30:00"]


def test_every_page_is_read_once_in_the_order_they_were_created():
    for number in range(250):
        Customer.objects.create(name=f"Customer {number:03}")
    names = [row["name"] for row in table(read("customers"))]
    assert names == [f"Customer {number:03}" for number in range(250)]


def test_an_empty_source_is_its_columns_alone():
    data = read("customers")
    assert data.rows == 0
    assert data.content.splitlines()[0].startswith("id,name,")
    assert table(data) == []


def test_a_column_the_person_does_not_see_does_not_go():
    Product.objects.create(name="Caña", sku="CANA", price=180, cost=60)
    seen = table(read("products", ctx_with("inventory.view_product")))[0]
    assert "cost" not in seen and seen["price"] == "1.80"
    assert table(read("products", ctx_for("hub_admin")))[0]["cost"] == "0.60"


def test_the_filters_of_the_list_apply():
    Customer.objects.create(name="Ana", is_active=True)
    Customer.objects.create(name="Bea", is_active=False)
    assert [row["name"] for row in table(read("customers", is_active=False))] == ["Bea"]


@pytest.fixture
def menu():
    """A coffee of 1,50 and a lunch of 12,00 in Inventory."""
    for name, sku, price, tax in (("Coffee", "COF", 150, "restaurant.drink"), ("Lunch", "LUN", 1200, "restaurant.food")):
        data = {"name": name, "sku": sku, "price": price, "tax_category_key": tax}
        run("inventory.product.create", data, system_context(A))


def charge(key: str, *lines: tuple[str, str], method: str = "card"):
    """A sale charged with ``method`` (by card by default) with a line of each ``(sku, quantity)``."""
    data = {"idempotency_key": key, "lines": [{"product": sku, "quantity": quantity} for sku, quantity in lines]}
    return run("sale.sale.complete", {**data, "payments": [{"method": method}]})


def test_a_block_asked_in_spanish_reads_the_sales_charged_in_cash_or_by_card_by_the_name_the_list_shows(menu):
    run("cash_register.session.open", {"opening_balance": 10000})
    in_cash = charge("source-cash-0001", ("COF", "2"), method="cash")
    by_card = [charge(f"source-card-000{n}", ("LUN", "1")) for n in range(1, 4)]
    spanish = ctx_for(language="es")
    cash_sales = table(read("sales", spanish, payment_method_name="Efectivo"))
    card_sales = table(read("sales", spanish, payment_method_name="Tarjeta"))
    cash_lines = table(read("sale_lines", spanish, payment_method_name="Efectivo"))
    assert [(row["number"], row["total"], row["payment_method_name"]) for row in cash_sales] == [
        (in_cash.number, "3.00", "Efectivo")
    ]
    assert [row["number"] for row in card_sales] == [sale.number for sale in by_card]
    assert [(row["number"], row["name"]) for row in cash_lines] == [(in_cash.number, "Coffee")]


def test_the_lines_of_the_sales_say_what_was_sold_of_each_product_in_units_of_its_currency(menu):
    first = charge("source-lines-0001", ("COF", "2"), ("LUN", "1"))
    second = charge("source-lines-0002", ("COF", "1"))
    data = read("sale_lines")
    rows = table(data)
    assert (data.key, data.rows) == ("sale_lines", 3)
    assert [(row["number"], row["name"], float(row["quantity"])) for row in rows] == [
        (first.number, "Coffee", 2),
        (first.number, "Lunch", 1),
        (second.number, "Coffee", 1),
    ]
    coffee = rows[0]
    assert (coffee["unit_price"], coffee["discount_percent"], coffee["line_total"], coffee["status"]) == (
        "1.50",
        "0.00",
        "3.00",
        "completed",
    )
    charged = timezone.localtime(first.created_at, business_zone()).replace(tzinfo=None)
    assert coffee["created_at"] == charged.isoformat()


# What is refused before anything is calculated


def test_more_rows_than_the_limit_are_refused_without_reading_them(monkeypatch):
    monkeypatch.setattr(sources, "MAX_ROWS", 3)
    for number in range(4):
        Customer.objects.create(name=f"Customer {number}")
    with pytest.raises(sources.SourceRefused) as refused:
        read("customers")
    assert refused.value.code == "source_too_large"
    assert "customers" in refused.value.message.lower()


def test_more_bytes_than_the_limit_are_refused(monkeypatch):
    monkeypatch.setattr(sources, "MAX_SOURCE_BYTES", 400)
    for number in range(20):
        Customer.objects.create(name=f"Customer with a rather long name {number}")
    with pytest.raises(sources.SourceRefused) as refused:
        read("customers")
    assert refused.value.code == "source_too_large"


def test_more_lines_of_the_sales_than_the_limit_are_refused(monkeypatch, menu):
    monkeypatch.setattr(sources, "MAX_ROWS", 1)
    charge("source-lines-0001", ("COF", "2"), ("LUN", "1"))
    with pytest.raises(sources.SourceRefused) as refused:
        read("sale_lines")
    assert refused.value.code == "source_too_large"
    assert "lines of the sales" in refused.value.message


def test_a_source_the_person_may_not_read_is_refused_by_name():
    with pytest.raises(sources.SourceRefused) as refused:
        read("customers", ctx_with("inventory.view_product"))
    assert refused.value.code == "source_forbidden"
    assert "customers" in refused.value.message.lower()


def test_a_source_whose_app_is_off_is_unavailable():
    turn_off("customer")
    with pytest.raises(sources.SourceRefused) as refused:
        read("customers")
    assert refused.value.code == "source_unavailable"


# The period and the order


def test_the_period_overrides_the_date_filters_of_a_source_that_has_them_and_the_order_is_reports_own():
    sales = sources.SOURCES["sales"]
    asked = {"status": "completed", "date_from": "2026-01-01"}
    period = (dt.date(2026, 11, 1), dt.date(2026, 11, 30))
    assert sources.filters(sales, asked, period) == {
        "status": "completed",
        "date_from": "2026-11-01",
        "date_to": "2026-11-30",
        "sort": "created_at",
        "dir": "asc",
    }
    assert sources.filters(sales, asked, WHOLE_TIME)["date_from"] == "2026-01-01"


def test_a_source_without_dates_keeps_its_filters_whatever_the_period():
    customers = sources.SOURCES["customers"]
    period = (dt.date(2026, 11, 1), dt.date(2026, 11, 30))
    assert sources.filters(customers, {"is_active": True}, period) == {
        "is_active": True,
        "sort": "created_at",
        "descending": False,
    }



def test_the_period_sets_the_business_days_of_the_lines_of_the_sales_too():
    period = (dt.date(2026, 11, 1), dt.date(2026, 11, 30))
    assert sources.filters(sources.SOURCES["sale_lines"], {"status": "completed"}, period) == {
        "status": "completed",
        "date_from": "2026-11-01",
        "date_to": "2026-11-30",
        "sort": "created_at",
        "dir": "asc",
    }


# Any other list


def test_any_other_list_is_a_source_with_the_name_and_the_days_its_list_gave():
    opened = [{"key": "expense.expense.list", "params": {}, "name": "Expenses", "dates": ["date_from", "date_to"]}]
    source = sources.source_of("expense.expense.list", opened)
    assert (source.key, source.operation, source.name, source.date_filters) == (
        "expense.expense.list",
        "expense.expense.list",
        "Expenses",
        ("date_from", "date_to"),
    )
    period = (dt.date(2026, 11, 1), dt.date(2026, 11, 30))
    assert sources.filters(source, {"paid": True}, period) == {"paid": True, "date_from": "2026-11-01", "date_to": "2026-11-30"}


def test_a_list_without_the_data_it_was_opened_with_goes_by_its_apps_name_and_has_no_days():
    source = sources.source_of("inventory.category.list")
    assert (str(source.name), source.date_filters) == ("Inventory", None)


def test_any_other_list_is_read_whole_with_its_filters_and_the_columns_the_person_sees():
    for name in ("Drinks", "Food", "Desserts"):
        run("inventory.category.create", {"name": name}, system_context(A))
    data = read("inventory.category.list", search="ss")
    assert data.key == "inventory.category.list"
    assert [row["name"] for row in table(data)] == ["Desserts"]


def test_a_list_of_an_app_the_person_may_not_read_is_refused_by_the_name_it_was_opened_with():
    asked = SourceIn(key="inventory.category.list")
    opened = [{"key": "inventory.category.list", "name": "Categories"}]
    with pytest.raises(sources.SourceRefused) as refused:
        sources.read(ctx_with("customer.view"), asked, WHOLE_TIME, opened)
    assert refused.value.code == "source_forbidden"
    assert "Categories" in refused.value.message


def offered_keys(ctx, opened: list[dict] = ()) -> list[str]:
    return [source.key for source in sources.offered(ctx, list(opened))]


def test_the_lists_a_notebook_was_opened_with_are_offered_right_after_reports_own_when_the_person_may_read_them():
    opened = [{"key": "inventory.category.list", "name": "Categories"}, {"key": "sales"}]
    keys = offered_keys(ctx_for("hub_admin"), opened)
    assert keys[:7] == ["sales", "sale_lines", "products", "customers", "invoices", "cash_sessions", "inventory.category.list"]
    assert keys.count("inventory.category.list") == 1 and keys.count("sales") == 1
    assert "inventory.category.list" not in offered_keys(ctx_with("sale.view_sale"), opened)


@pytest.mark.parametrize("period", [WHOLE_TIME, (dt.date(2026, 1, 1), dt.date(2026, 12, 31))])
def test_a_list_that_only_reads_a_few_days_at_once_refuses_a_period_it_cannot_read(period):
    days = {"date_from": "2026-12-01", "date_to": "2026-12-07"}
    opened = [{"key": "appointment.appointment.list", "params": days, "name": "Agenda", "dates": ["date_from", "date_to"]}]
    asked = SourceIn(key="appointment.appointment.list", params=days)
    with pytest.raises(sources.SourceRefused) as refused:
        sources.read(ctx_for("hub_admin"), asked, period, opened)
    assert refused.value.code == "source_unavailable"
    assert refused.value.message == "Agenda cannot be read for this period: choose a shorter one."


# Every list of an app on: an app added tomorrow brings its lists without Reports naming them


class EntryRow(Schema):
    id: int
    amount: int


class EntryListIn(Schema):
    limit: int = 100
    offset: int = 0


class EntryListOut(Schema):
    rows: list[EntryRow]
    total: int


class LedgerConfig(LiveAppConfig):
    label = "ledger"
    verbose_name = "Ledger"
    kind = "app"
    path = str(Path(__file__).parent)


LEDGER_LIST = Operation(
    name="ledger.entry.list",
    kind="query",
    permission="ledger.view_entry",
    input=EntryListIn,
    output=EntryListOut,
    expose_api=False,
    ai=None,
    fn=lambda ctx, data: {"rows": [], "total": 0},
)


@pytest.fixture
def ledger(monkeypatch):
    """A made-up app installed in the Hub and turned on in the business, with one list, which Reports knows nothing of."""
    # Loading the routes mounts the api.py of every installed app, and this app has no module to look into: they are
    # loaded before it is installed, so that it does not matter which test of the process would load them first.
    import_module(settings.ROOT_URLCONF)
    monkeypatch.setitem(installed.app_configs, "ledger", LedgerConfig("ledger", types.ModuleType("ledger")))
    monkeypatch.setitem(registry, LEDGER_LIST.name, LEDGER_LIST)
    # A screen reads it and a person may be given its permission, which the process reads once of the apps it starts with.
    monkeypatch.setattr("live.screens.used", used | {LEDGER_LIST.name})
    permissions = declared_permissions() | {LEDGER_LIST.permission}
    monkeypatch.setattr("live.meta.declared_permissions", lambda: permissions)
    AppActivation.objects.create(host=A.key, app="ledger", state="on", chosen=True)
    activation.forget(A.key)
    yield
    activation.forget(A.key)


def test_the_list_of_an_app_reports_does_not_know_is_offered_to_whoever_may_read_it_while_it_is_on(ledger):
    reader = ctx_with("reports.manage", "ledger.view_entry")
    assert offered_keys(reader) == ["ledger.entry.list"]
    assert offered_keys(ctx_with("reports.manage")) == []
    turn_off("ledger")
    assert offered_keys(reader) == []


def test_the_lists_of_expenses_are_offered_while_its_app_is_on_and_the_person_may_read_them():
    admin = ctx_for("hub_admin")
    assert "expense.expense.list" in offered_keys(admin)
    assert "expense.expense.list" not in offered_keys(ctx_with("sale.view_sale"))
    turn_off("expense")
    assert [key for key in offered_keys(admin) if key.startswith("expense.")] == []


def test_reports_own_sources_come_first_and_each_list_is_offered_once():
    keys = offered_keys(ctx_for("hub_admin"))
    assert keys[:6] == ["sales", "sale_lines", "products", "customers", "invoices", "cash_sessions"]
    assert len(keys) == len(set(keys)) and "sale.sale.list" not in keys and "inventory.product.list" not in keys


@pytest.mark.parametrize(
    "name",
    [
        "base.approval.list",  # the platform's, not an app's
        "sale.sale.by_staff",  # a summary of a period, not a list read a page at a time
    ],
)
def test_only_the_lists_of_an_app_that_the_assistant_reads_a_page_at_a_time_are_offered(name):
    assert name not in offered_keys(ctx_for("hub_admin"))


def test_a_list_kept_from_the_assistant_is_not_offered(monkeypatch):
    name = "expense.statement.list"
    assert name in offered_keys(ctx_for("hub_admin"))
    monkeypatch.setitem(registry, name, dataclasses.replace(registry[name], ai=None, not_for_models="system"))
    assert name not in offered_keys(ctx_for("hub_admin"))
