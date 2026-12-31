"""The business's own fields on a supplier (EXPENSE-F11): filled in on its window, searched and filtered in the list. A
supplier made by confirming an expense asks for none."""

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import InvalidPayload
from live.live_registry import live_registry
from live.models import OutboxEvent
from live.operations import get

from apps.expense.models import Supplier
from apps.expense.tests.conftest import HUB_DB, ctx_for, in_business_a, make_expense, ready_to_confirm, run
from base import assistant
from base.events import CUSTOM_FIELD_EVENTS
from base.models.custom_fields import CustomField
from base.tenancy.context import current_alias
from base.tests.blueprint_round_trip import app_report, call, ctx, data_of, exported, loaded_back

__all__ = ["ctx", "in_business_a"]
pytestmark = HUB_DB


def field(name: str, **more) -> CustomField:
    return CustomField.objects.create(entity="expense.supplier", name=name, **more)


def sent(**values) -> list[dict]:
    fields = {field.name: str(field.id) for field in CustomField.objects.all()}
    return [{"field_id": fields[name], "value": value} for name, value in values.items()]


def supplier(name: str = "Iberdrola", tax_id: str = "", **more) -> Supplier:
    return Supplier.objects.create(name=name, tax_id=tax_id, **more)


def kept(row) -> dict[str, str]:
    return {field.name: field.value for field in row.custom_fields}


def test_the_window_saves_the_values_and_tells_only_of_a_change():
    field("Contact")
    field("Discount", field_type="number")
    iberdrola = supplier()
    changed = run("expense.supplier.update", {"id": str(iberdrola.id), "field_values": sent(Contact="Ana", Discount="5")})
    assert (kept(changed), changed.expense_count) == ({"Contact": "Ana", "Discount": "5"}, 0)
    run("expense.supplier.update", {"id": str(iberdrola.id), "field_values": sent(Contact="Ana")})
    assert kept(run("expense.supplier.get", {"id": str(iberdrola.id)})) == {"Contact": "Ana", "Discount": "5"}
    assert OutboxEvent.objects.filter(name="expense.supplier.updated").count() == 1


def test_a_refused_value_and_a_required_one_left_empty_change_nothing():
    contact = field("Contact", is_required=True)
    discount = field("Discount", field_type="number")
    iberdrola = supplier()
    with pytest.raises(InvalidPayload) as refused:
        run("expense.supplier.update", {"id": str(iberdrola.id), "name": "Other", "field_values": sent(Discount="a lot")})
    assert set(refused.value.fields) == {f"field_values.{contact.id}", f"field_values.{discount.id}"}
    iberdrola.refresh_from_db()
    assert (iberdrola.name, iberdrola.custom_data) == ("Iberdrola", {})
    assert run("expense.supplier.update", {"id": str(iberdrola.id), "name": "Other"}).name == "Other"


def test_confirming_the_first_expense_of_a_supplier_asks_for_no_field():
    field("Contact", is_required=True)
    expense = ready_to_confirm()
    run("expense.expense.confirm", {"id": str(expense.id)})
    assert Supplier.objects.get().custom_data == {}


def test_the_field_is_held_before_the_supplier():
    field("Contact")
    iberdrola = supplier()
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        run("expense.supplier.update", {"id": str(iberdrola.id), "field_values": sent(Contact="Ana")})
    held = [query["sql"] for query in queries.captured_queries if "FOR UPDATE" in query["sql"]]
    assert ["base_customfield" in held[0], "expense_supplier" in held[1]] == [True, True]


def test_the_list_finds_and_narrows_by_them_and_each_row_brings_its_values():
    contact = field("Contact")
    local = field("Local", field_type="boolean")
    iberdrola = supplier(custom_data={str(contact.id): "Begoña"})
    kiosk = supplier("Kiosk", custom_data={str(local.id): "true"})
    make_expense(supplier=kiosk)

    def found(**asked) -> list:
        return [row.id for row in run("expense.supplier.list", asked).rows]

    assert (found(search="begona"), found(search="kiosk")) == ([iberdrola.id], [kiosk.id])
    assert found(field_filters=[f"{local.id}:true"]) == [kiosk.id]
    rows = run("expense.supplier.list", {}).rows
    assert [(row.field_values, row.expense_count) for row in rows] == [({str(contact.id): "Begoña"}, 0), ({str(local.id): "true"}, 1)]


def test_an_open_window_follows_the_fields():
    assert all("expense.supplier.get" in live_registry.affected([event]) for event in CUSTOM_FIELD_EVENTS)


def test_the_assistants_card_says_each_value_by_the_name_of_its_field():
    local = field("Local", field_type="boolean")
    arguments = {"id": str(supplier().id), "field_values": [{"field_id": str(local.id), "value": "true"}]}
    card = assistant.cards.card(get("expense.supplier.update"), arguments, "en", ctx_for())
    [said] = [datum["value"] for datum in card["fields"] if datum["name"] == "field_values"]
    assert said == [{"field_id": "Local", "value": "Yes"}]


def test_the_fields_travel_in_a_copy_and_the_suppliers_with_their_values_do_not(ctx):
    contact = field("Contact")
    supplier(custom_data={str(contact.id): "Begoña"})
    file = exported(ctx, ["expense"])
    assert "Begoña" not in str(data_of(ctx, ["expense"]))
    call(ctx, "base.record_field.delete", id=contact.id)
    parts = {part["key"]: part["created"] for part in app_report(loaded_back(ctx, file), "expense")["datasets"]}
    assert parts["expense.supplier_field"] == 1
