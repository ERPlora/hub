"""A column of a source that names a record of the business by its id or its key (a product's categories, the category
of a line, who served a sale, a product's tax category) carries beside it the record's name as the person reads it, so
a block groups and shows a category by its name, never by its id; the model that writes the block's code is told which
column holds the names. Whichever list a source is, its marked columns get their names: the piece is the source's, not
one list's."""

import json
from typing import Annotated
from uuid import UUID

import pytest
from live.assistant import REFERS
from live.context import system_context
from live.operations import registry
from pydantic import BaseModel, Field

from apps.reports import assistant, record_names, sources
from base import list_reading
from base.schemas.assistant import names

from .conftest import HUB_DB, A, ctx_for, ctx_with, read, run, table

#: The records a line of a sale names in words of its own: its sale by its number and its product by what was sold.
#: Each pair is the exact column of the line and the column of the same row that names its record.
NAMED_BY_THE_ROW = {("sale_lines", "sale_id"): "number", ("sale_lines", "product_id"): "name"}


def header(data: sources.SourceData) -> list[str]:
    return data.content.splitlines()[0].split(",")


def category(name: str) -> str:
    return str(run("inventory.category.create", {"name": name}, system_context(A)).id)


def product(name: str, sku: str, *categories: str, tax: str = "restaurant.drink") -> None:
    data = {"name": name, "sku": sku, "price": 150, "tax_category_key": tax, "category_ids": list(categories)}
    run("inventory.product.create", data, system_context(A))


def member(first: str, last: str) -> str:
    return str(run("staff.member.create", {"first_name": first, "last_name": last}).id)


def charge(key: str, sku: str, staff_id: str | None = None):
    data = {"idempotency_key": key, "lines": [{"product": sku, "quantity": "1"}], "payments": [{"method": "card"}]}
    return run("sale.sale.complete", {**data, "staff_id": staff_id} if staff_id else data)


# The names beside the ids


@HUB_DB
def test_a_products_categories_go_by_their_names_beside_their_ids():
    drinks, coffees = category("Drinks"), category("Coffees")
    product("Espresso", "ESP", coffees, drinks)
    product("Water", "WAT", drinks)
    data = read("products")
    columns = header(data)
    assert columns[columns.index("category_ids") + 1] == "category_names"
    rows = {row["name"]: row for row in table(data)}
    assert json.loads(rows["Espresso"]["category_names"]) == ["Coffees", "Drinks"]
    assert json.loads(rows["Espresso"]["category_ids"]) == [coffees, drinks]
    assert json.loads(rows["Water"]["category_names"]) == ["Drinks"]


@HUB_DB
def test_a_products_tax_category_goes_by_its_name():
    product("Croquetas", "CRO", tax="restaurant.food")
    [row] = table(read("products"))
    assert (row["tax_category_key"], row["tax_category_name"]) == ("restaurant.food", "Restaurant — food")


@HUB_DB
def test_a_record_goes_by_its_name_in_the_language_of_whoever_asks():
    product("Croquetas", "CRO", tax="restaurant.food")
    [row] = table(read("products", ctx_for("hub_admin", language="es")))
    assert row["tax_category_name"] == "Restauración — comida"


@HUB_DB
def test_the_lines_of_the_sales_name_their_category_and_who_served_them():
    product("Espresso", "ESP", category("Coffees"))
    charge("names-lines-0001", "ESP", member("Ana", "López"))
    data = read("sale_lines")
    columns = header(data)
    assert columns[columns.index("category_id") + 1] == "category_name"
    assert columns[columns.index("staff_id") + 1] == "staff_name"
    [row] = table(data)
    assert (row["name"], row["category_name"], row["staff_name"]) == ("Espresso", "Coffees", "Ana López")


@HUB_DB
def test_the_sales_name_who_served_them_and_one_without_anybody_goes_without_a_name():
    product("Espresso", "ESP")
    charge("names-sales-0001", "ESP", member("Ana", "López"))
    charge("names-sales-0002", "ESP")
    assert [row["staff_name"] for row in table(read("sales"))] == ["Ana López", ""]


@HUB_DB
def test_a_record_the_person_may_not_read_goes_without_its_name():
    product("Espresso", "ESP", category("Coffees"))
    [row] = table(read("products", ctx_with("inventory.view_product")))
    assert row["category_ids"] != "[]"
    assert row["category_names"] == "[]"


@HUB_DB
def test_each_record_is_read_once_however_many_rows_name_it(monkeypatch):
    drinks = category("Drinks")
    for number in range(5):
        product(f"Drink {number}", f"DR{number}", drinks)
    asked = []
    named = record_names.record_name

    def counting(op, ctx, value, prop):
        asked.append(value)
        return named(op, ctx, value, prop)

    monkeypatch.setattr(record_names, "record_name", counting)
    assert {row["category_names"] for row in table(read("products"))} == {'["Drinks"]'}
    # Its category and its tax category, each once for the five products.
    assert sorted(asked) == sorted([drinks, "restaurant.drink"])


@HUB_DB
def test_any_other_list_gets_the_names_of_the_records_it_marks_too():
    product("Espresso", "ESP", category("Coffees"))
    [row] = table(read("inventory.product.list"))
    assert json.loads(row["category_names"]) == ["Coffees"]


# Which columns get names


class _Row(BaseModel):
    id: UUID
    customer_id: Annotated[UUID | None, Field(json_schema_extra=names("customer.customer.detail"))] = None
    customer_name: str = ""
    zone_id: Annotated[UUID, Field(json_schema_extra=names("table.zone.get"))]
    tag_ids: list[Annotated[UUID, Field(json_schema_extra=names("task.tag.get"))]] = []
    plan_key: Annotated[str, Field(json_schema_extra=names("demo.plan.get", by="key"))] = ""
    note_id: UUID | None = None


def test_a_marked_column_is_named_beside_it_unless_its_row_already_names_it():
    seen = list(_Row.model_fields)
    found = [(naming.of, naming.column, naming.many) for naming in record_names.namings(_Row, seen)]
    assert found == [("zone_id", "zone_name", False), ("tag_ids", "tag_names", True), ("plan_key", "plan_name", False)]
    assert record_names.header(seen, record_names.namings(_Row, seen)) == [
        "id",
        "customer_id",
        "customer_name",
        "zone_id",
        "zone_name",
        "tag_ids",
        "tag_names",
        "plan_key",
        "plan_name",
        "note_id",
    ]


def test_a_column_the_person_does_not_see_is_not_named():
    assert [naming.of for naming in record_names.namings(_Row, ["id", "tag_ids"])] == ["tag_ids"]


@HUB_DB
def test_the_model_is_told_which_column_holds_the_names():
    told = assistant.source_text(ctx_for("hub_admin"), sources.SOURCES["products"])
    assert "category_ids (list of ids), category_names (the names of category_ids)" in told
    told = assistant.source_text(ctx_for("hub_admin"), sources.SOURCES["sale_lines"])
    assert "category_id (id), category_name (the name of category_id)" in told


# The whole class: every record Reports' own sources name by an id goes with its name


def _relations(source: sources.Source) -> list[str]:
    """The columns of ``source`` that hold the id of another record, or the ids of several."""
    properties = sources.row_schema(source).model_json_schema()["properties"]
    return [name for name, prop in properties.items() if name != "id" and _holds_ids(prop)]


def _holds_ids(prop: dict) -> bool:
    branches = [prop, *prop.get("anyOf", [])]
    return any(b.get("format") == "uuid" or (b.get("items") or {}).get("format") == "uuid" for b in branches)


@HUB_DB
@pytest.mark.parametrize("key", list(sources.SOURCES))
def test_every_record_a_source_of_reports_names_by_its_id_goes_with_its_name(key):
    source = sources.SOURCES[key]
    ctx = ctx_for("hub_admin")
    columns = record_names.header(sources.columns(ctx, source), sources.namings(ctx, source))
    unnamed = []
    for name in _relations(source):
        stem = name.removesuffix("_ids").removesuffix("_id")
        beside = {f"{stem}_name", f"{stem}_names", f"{stem}_number", NAMED_BY_THE_ROW.get((key, name))}
        if not beside & set(columns):
            unnamed.append(name)
    assert unnamed == []


def test_the_class_finds_the_relations_of_the_sources_it_guards():
    assert {"category_ids", "tax_category_id"} <= set(_relations(sources.SOURCES["products"]))
    assert {"category_id", "staff_id", "sale_id"} <= set(_relations(sources.SOURCES["sale_lines"]))


def _marks(op) -> list[tuple[str, dict]]:
    """Each column of the rows of the list ``op`` marked as naming a record, with its mark."""
    found = []
    for name, prop in list_reading.row_schema(op).model_json_schema()["properties"].items():
        for branch in [prop, *prop.get("anyOf", []), prop.get("items") or {}]:
            if REFERS in branch:
                found.append((name, branch[REFERS]))
    return found


def test_every_mark_on_the_rows_of_a_list_names_a_read_that_takes_it_and_answers_the_name():
    broken = []
    for name in sorted(registry):
        op = list_reading.list_operation(name)
        for column, mark in _marks(op) if op is not None else []:
            read = registry.get(mark["read"])
            answers = read.output.model_fields if read is not None else {}
            if read is None or mark["by"] not in read.input.model_fields or not set(mark["name"]) <= set(answers):
                broken.append(f"{name}.{column}")
    assert broken == []
