"""The business's own fields on a product (INVENTORY-F01, F02): given when it is created or edited, shown on its sheet,
searched and filtered in the list, and carried by a backup. The till never reads them."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import translation
from live.errors import InvalidPayload
from live.live_registry import live_registry
from live.models import OutboxEvent

from apps.inventory import events
from apps.inventory.models import Product
from apps.inventory.tests.conftest import HUB_DB, general, in_business_a, names, product, read_csv
from apps.inventory.tests.test_assistant_card_records import shown
from base.events import CUSTOM_FIELD_EVENTS
from base.models.custom_fields import CustomField
from base.tenancy.context import current_alias
from base.tests.blueprint_round_trip import app_report, call, ctx, exported, loaded_back

__all__ = ["ctx", "general", "in_business_a"]
pytestmark = HUB_DB


def field(name: str, **more) -> CustomField:
    return CustomField.objects.create(entity="inventory.product", name=name, **more)


def sent(**values) -> list[dict]:
    fields = {field.name: field.id for field in CustomField.objects.all()}
    return [{"field_id": fields[name], "value": value} for name, value in values.items()]


def kept(row) -> dict[str, str]:
    return {field.name: field.value for field in row.custom_fields}


def test_a_product_is_created_with_the_values_its_form_gives(ctx, general):
    field("Size", field_type="select", options=["S", "M"])
    field("Origin")
    made = call(ctx, "inventory.product.create", name="Shirt", price=900, tax_category_key=general.key, field_values=sent(Size="M"))
    assert kept(made) == {"Origin": "", "Size": "M"}
    assert kept(call(ctx, "inventory.product.get", id=made.id)) == {"Origin": "", "Size": "M"}


def test_a_required_field_is_asked_by_the_form_and_not_by_a_quick_create(ctx, general):
    origin = field("Origin", is_required=True)
    asked = {"name": "Shirt", "price": 900, "tax_category_key": general.key}
    with pytest.raises(InvalidPayload) as refused:
        call(ctx, "inventory.product.create", **asked, field_values=[])
    assert list(refused.value.fields) == [f"field_values.{origin.id}"]
    assert not Product.objects.exists()
    assert kept(call(ctx, "inventory.product.create", **asked)) == {"Origin": ""}


def test_an_edit_changes_only_the_values_it_sends_and_says_so_once(ctx, general):
    field("Origin")
    field("Size")
    shirt = product("Shirt", tax=general)
    changed = call(ctx, "inventory.product.update", id=shirt.id, field_values=sent(Origin="Lugo", Size="M"))
    assert kept(changed) == {"Origin": "Lugo", "Size": "M"}
    call(ctx, "inventory.product.update", id=shirt.id, field_values=sent(Origin="Lugo"))
    assert kept(call(ctx, "inventory.product.update", id=shirt.id, field_values=sent(Size=""))) == {"Origin": "Lugo", "Size": ""}
    assert OutboxEvent.objects.filter(name=events.PRODUCT_UPDATED).count() == 2


def test_a_refused_value_changes_nothing_of_the_product(ctx, general):
    weight = field("Weight", field_type="number")
    shirt = product("Shirt", tax=general)
    with pytest.raises(InvalidPayload) as refused:
        call(ctx, "inventory.product.update", id=shirt.id, name="Coat", field_values=sent(Weight="heavy"))
    assert list(refused.value.fields) == [f"field_values.{weight.id}"]
    shirt.refresh_from_db()
    assert (shirt.name, shirt.custom_data) == ("Shirt", {})


def test_the_field_is_held_before_the_product(ctx, general):
    field("Origin")
    shirt = product("Shirt", tax=general)
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        call(ctx, "inventory.product.update", id=shirt.id, field_values=sent(Origin="Lugo"))
    held = [query["sql"] for query in queries.captured_queries if "FOR UPDATE" in query["sql"]]
    assert ["base_customfield" in held[0], "inventory_product" in held[1]] == [True, True]


def test_the_list_and_its_file_find_and_narrow_by_the_fields_and_each_row_brings_its_values(ctx, general):
    origin, vegan = field("Origin"), field("Vegan", field_type="boolean")
    product("Shirt", tax=general, custom_data={str(origin.id): "Lúgo"})
    product("Coat", tax=general, custom_data={str(vegan.id): "true"})

    def listed(**asked):
        return call(ctx, "inventory.product.list", **asked)

    def in_file(**asked) -> list[str]:
        return [row[0] for row in read_csv(call(ctx, "inventory.product.export", **asked), ",")[1:]]

    assert names(listed(search="lugo")) == in_file(search="lugo") == ["Shirt"]
    assert names(listed(search="coat")) == ["Coat"]
    assert names(listed(field_filters=[f"{vegan.id}:true"])) == in_file(field_filters=[f"{vegan.id}:true"]) == ["Coat"]
    assert [row.field_values for row in listed().rows] == [{str(vegan.id): "true"}, {str(origin.id): "Lúgo"}]


def test_what_the_till_reads_carries_none(ctx, general):
    origin = field("Origin")
    product("Shirt", tax=general, custom_data={str(origin.id): "Lugo"})
    [sold] = call(ctx, "inventory.product.list_for_sale").rows
    assert not {"custom_fields", "field_values", "custom_data"} & set(sold.model_dump())


def test_an_open_sheet_follows_the_fields():
    assert all("inventory.product.get" in live_registry.affected([event]) for event in CUSTOM_FIELD_EVENTS)


def test_the_assistants_card_says_each_value_by_the_name_of_its_field(general):
    vegan = field("Vegan", field_type="boolean")
    shirt = product("Shirt", tax=general)
    values = [{"field_id": str(vegan.id), "value": "true"}]
    for name, more in (("update", {"id": str(shirt.id)}), ("create", {"name": "Coat", "price": 1, "tax_category_key": general.key})):
        said = shown(f"inventory.product.{name}", {**more, "field_values": values})
        assert said["field_values"] == [{"field_id": "Vegan", "value": "Yes"}]


def test_a_backup_brings_the_fields_and_the_values_back_with_the_product(ctx, general):
    field("Origin", is_required=True)
    field("Size")
    made = call(ctx, "inventory.product.create", name="Shirt", sku="S-1", price=900, tax_category_key=general.key,
                field_values=sent(Origin="Lugo", Size="M"))  # fmt: skip
    file = exported(ctx, ["inventory"])
    call(ctx, "inventory.product.delete", id=made.id)
    for row in call(ctx, "base.record_field.list", limit=100).rows:
        call(ctx, "base.record_field.delete", id=row.id)

    report = loaded_back(ctx, file)

    parts = {part["key"]: (part["created"], part["failed"]) for part in app_report(report, "inventory")["datasets"]}
    assert parts["inventory.product_field_value"] == (2, 0)
    [back] = call(ctx, "inventory.product.list", limit=100).rows
    assert kept(call(ctx, "inventory.product.get", id=back.id)) == {"Origin": "Lugo", "Size": "M"}


# ── The file of the catalog (INVENTORY-F09, F11) ──


def the_file(ctx) -> list[list[str]]:
    return read_csv(call(ctx, "inventory.product.export"), ",")


def test_the_file_of_the_catalog_ends_with_a_column_per_field_as_a_person_reads_it(ctx, general):
    weight = field("Weight", field_type="number", sort_order=1)
    vegan = field("Vegan", field_type="boolean", sort_order=2)
    origin = field("Origin", sort_order=3)
    field("Old", is_active=False)
    product("Shirt", tax=general, custom_data={str(weight.id): "1.5", str(vegan.id): "true", str(origin.id): "=Lugo"})
    product("Tie", tax=general)
    header, shirt, tie = the_file(ctx)
    assert (header[-4:], shirt[-3:], tie[-3:]) == (["Active", "Weight", "Vegan", "Origin"], ["1.5", "Yes", "'=Lugo"], ["", "", ""])
    with translation.override("es"):
        assert read_csv(call(ctx, "inventory.product.export"), ";")[1][-3:] == ["1,5", "Sí", "'=Lugo"]


def imported(ctx, *values, **more):
    row = {"line": 2, "name": "Shirt", "sku": "S-1", "tax_category_key": "product.general", "field_values": list(values)}
    return call(ctx, "inventory.product.bulk_create", rows=[row], **more)


def test_a_file_brings_the_values_of_each_row_and_asks_for_no_required_one(ctx, general):
    field("Origin")
    field("Vegan", field_type="boolean")
    field("Brand", is_required=True)
    assert imported(ctx, *sent(Origin="'=Lugo", Vegan="true"), dry_run=True).ready == 1
    assert not Product.objects.exists()
    [row] = imported(ctx, *sent(Origin="'=Lugo", Vegan="true")).rows
    assert kept(call(ctx, "inventory.product.get", id=row.id)) == {"Brand": "", "Origin": "=Lugo", "Vegan": "true"}


def test_a_row_with_a_value_its_field_does_not_take_fails_saying_which(ctx, general):
    field("Weight", field_type="number")
    gone = {"field_id": "0199a1b2-0000-7000-8000-000000000001", "value": "x"}
    assert [(row.status, row.reason) for row in imported(ctx, *sent(Weight="heavy")).rows] == [("failed", "Weight: Enter a number.")]
    assert [(row.status, row.reason) for row in imported(ctx, gone).rows] == [("failed", "That field no longer exists.")]
    assert not Product.objects.exists()


def test_the_fields_of_a_file_are_read_once_however_many_rows_it_has(ctx, general):
    field("Origin")
    rows = [{"line": n, "name": f"P{n}", "sku": f"P-{n}", "tax_category_key": general.key, "field_values": sent(Origin="Lugo")} for n in range(2, 6)]
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        call(ctx, "inventory.product.bulk_create", rows=rows, dry_run=True)
    assert len([query for query in queries.captured_queries if "base_customfield" in query["sql"]]) == 1
