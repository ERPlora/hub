"""A record's values of the business's own fields (``base.services.custom_values``): checked, put on it, moved to another
and shown. What Customers does with them, in its own tests."""

from dataclasses import replace

import pytest
from django.apps import apps
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.context import OperationContext
from live.errors import InvalidPayload, PermissionDenied

from apps.customer.models import Customer
from base.queries.custom_fields import shown_on, values_by_name
from base.schemas.custom_fields import CustomFieldValueIn
from base.services.custom_values import hold_sent, move_values, put_sent, set_values
from base.tenancy.context import current_alias
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.custom_field_cards import card, custom_field

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def ctx(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language="en")


def put(record, *sent, required=True, permissions=()) -> bool:
    return set_values(
        ctx(*permissions), record, [CustomFieldValueIn(field_id=field.id, value=value) for field, value in sent], required=required
    )


def test_what_changes_is_put_on_the_record_and_said():
    pet, vegan, size = custom_field("Pet"), custom_field("Vegan", field_type="boolean"), custom_field("Size")
    ana = card(kept={pet: "Luna", size: "M"})
    assert put(ana, (pet, "Luna")) is False
    assert put(ana, (vegan, "1"), (size, "")) is True
    assert values_by_name(ana) == {"Pet": "Luna", "Vegan": "true"}


def sent(*values) -> list[CustomFieldValueIn]:
    return [CustomFieldValueIn(field_id=field.id, value=value) for field, value in values]


def test_a_change_that_sends_no_values_touches_none_and_asks_for_none():
    custom_field("Pet", is_required=True)
    ana = card()
    assert put_sent(ctx(), ana, None) == {}
    with pytest.raises(InvalidPayload):
        put_sent(ctx(), ana, [])


def test_what_a_change_sends_is_said_as_the_column_it_changes():
    pet = custom_field("Pet")
    ana = card(kept={pet: "Luna"})
    assert put_sent(ctx(), ana, sent((pet, "Luna"))) == {}
    assert put_sent(ctx(), ana, sent((pet, "Rex"))) == {"custom_data": {str(pet.id): "Rex"}}
    assert ana.custom_data == {str(pet.id): "Rex"}


def test_only_the_fields_a_change_sends_are_held():
    pet = custom_field("Pet")
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        hold_sent(Customer, None)
        hold_sent(Customer, [])
        assert len(queries) == 0
        hold_sent(Customer, sent((pet, "Rex")))
    assert ["FOR UPDATE" in query["sql"] for query in queries.captured_queries] == [True]


def test_a_refused_value_names_every_problem_and_changes_nothing():
    pet, born = custom_field("Pet", is_required=True), custom_field("Born", field_type="date")
    visits, old = custom_field("Visits", field_type="number"), custom_field("Old", is_active=False)
    ana = card()
    with pytest.raises(InvalidPayload) as error:
        put(ana, (born, "14/10/2026"), (visits, "inf"), (old, "x"))
    assert {name: str(text) for name, text in error.value.fields.items()} == {
        f"field_values.{born.id}": "Enter a valid date.",
        f"field_values.{visits.id}": "Enter a number.",
        f"field_values.{old.id}": "That field no longer exists.",
        f"field_values.{pet.id}": "This field is required.",
    }
    assert ana.custom_data == {}


def test_a_required_field_does_not_stop_what_is_not_the_records_own_form():
    custom_field("Pet", is_required=True)
    size, ana = custom_field("Size"), card()
    assert put(ana, (size, "M"), required=False) is True


def test_what_the_record_lacks_moves_and_what_both_have_stays_with_each():
    pet, size = custom_field("Pet"), custom_field("Size")
    survivor, duplicate = card("Ana", {pet: "Luna"}), card("ana", {pet: "Rex", size: "M"})
    move_values(duplicate, survivor)
    assert values_by_name(survivor) == {"Pet": "Luna", "Size": "M"}
    assert values_by_name(duplicate) == {"Pet": "Rex"}


def test_a_record_shows_its_active_fields_in_their_order_with_or_without_a_value():
    later, first = custom_field("Pet", sort_order=2), custom_field("Size", sort_order=1, field_type="select", options=["M"])
    old = custom_field("Old", is_active=False)
    ana = card(kept={later: "Luna", old: "x"})
    assert [(field["name"], field["value"], field["options"]) for field in shown_on(ctx(), ana)] == [
        ("Size", "", ["M"]),
        ("Pet", "Luna", []),
    ]
    assert first.id == shown_on(ctx(), ana)[0]["field_id"]


def test_the_values_that_ask_for_a_permission_are_neither_read_nor_written_without_it(monkeypatch):
    config = apps.get_app_config("customer")
    [entity] = config.custom_field_entities
    monkeypatch.setattr(config, "custom_field_entities", (replace(entity, permission="customer.merge"),))
    pet = custom_field("Pet")
    ana = card(kept={pet: "Luna"})
    assert shown_on(ctx("customer.view"), ana) == []
    assert [field["value"] for field in shown_on(ctx("customer.merge"), ana)] == ["Luna"]
    with pytest.raises(PermissionDenied):
        put(ana, (pet, "Rex"), permissions=("customer.view",))
    assert put(ana, (pet, "Rex"), permissions=("customer.merge",)) is True
