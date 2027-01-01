"""The business's own fields in a list (``base.queries.custom_field_lists``): found by what their texts say, narrowed by a
choice or a yes or no, and each row with its values, for the download."""

from dataclasses import replace

import pytest
from django.apps import apps
from live.context import OperationContext
from live.errors import InvalidPayload

from apps.customer.models import Customer
from base.queries.custom_field_lists import narrowed, saying, with_values
from base.tenancy.tests.business import A, HUB_DB, in_business_a
from base.tests.custom_field_cards import card, custom_field

__all__ = ["in_business_a"]

pytestmark = HUB_DB


def ctx(*permissions: str) -> OperationContext:
    return OperationContext(scope=A, actor="tester", permissions=frozenset(permissions), language="en")


def names(rows) -> list[str]:
    return sorted(row.name for row in rows)


@pytest.fixture
def own_permission(monkeypatch):
    config = apps.get_app_config("customer")
    [entity] = config.custom_field_entities
    monkeypatch.setattr(config, "custom_field_entities", (replace(entity, permission="customer.merge"),))


def test_a_text_is_found_whatever_its_case_and_accents_and_only_in_the_active_texts():
    pet, notes = custom_field("Pet"), custom_field("Notes", field_type="textarea")
    size, old = custom_field("Size", field_type="select", options=["Luna"]), custom_field("Old", is_active=False)
    for name, field in (("Ana", pet), ("Bea", notes), ("Carla", size), ("Dora", old)):
        card(name, {field: "Lúna"})
    assert names(Customer.objects.filter(saying(ctx(), Customer, "LUNA"))) == ["Ana", "Bea"]
    assert names(Customer.objects.filter(saying(ctx(), Customer, "%"))) == []


def test_without_text_fields_nothing_is_found_by_them():
    card("Ana")
    assert names(Customer.objects.filter(saying(ctx(), Customer, "Ana"))) == []


def test_a_choice_and_a_yes_or_no_narrow_the_list_and_no_is_also_what_was_never_said():
    size, vip = custom_field("Size", field_type="select", options=["S", "a:b"]), custom_field("VIP", field_type="boolean")
    card("Ana", {size: "a:b", vip: "true"})
    card("Bea", {size: "a:b", vip: "false"})
    card("Carla", {size: "S"})
    cards = Customer.objects.all()
    assert names(narrowed(ctx(), cards, [f"{size.id}:a:b"])) == ["Ana", "Bea"]
    assert names(narrowed(ctx(), cards, [f"{size.id}:a:b", f"{vip.id}:true"])) == ["Ana"]
    assert names(narrowed(ctx(), cards, [f"{vip.id}:false"])) == ["Bea", "Carla"]
    assert names(narrowed(ctx(), cards, [])) == ["Ana", "Bea", "Carla"]


def test_a_filter_by_anything_else_is_refused():
    pet = custom_field("Pet")
    for wrong in (f"{pet.id}:Luna", "nonsense", "0199a1b2-0000-7000-8000-000000000001:S"):
        with pytest.raises(InvalidPayload) as error:
            narrowed(ctx(), Customer.objects.all(), [wrong])
        assert error.value.code == "base.record_field_unavailable"


def test_each_row_brings_its_values_by_the_id_of_their_active_field():
    pet, old = custom_field("Pet"), custom_field("Old", is_active=False)
    card("Ana", {pet: "Luna", old: "x"})
    [ana] = with_values(ctx(), Customer, list(Customer.objects.all()))
    assert ana.field_values == {str(pet.id): "Luna"}


def test_whoever_lacks_the_permission_neither_finds_narrows_nor_reads_by_them(own_permission):
    pet = custom_field("Pet")
    vip = custom_field("VIP", field_type="boolean")
    card("Ana", {pet: "Luna", vip: "true"})
    blind = ctx("customer.view")
    assert names(Customer.objects.filter(saying(blind, Customer, "Luna"))) == []
    with pytest.raises(InvalidPayload):
        narrowed(blind, Customer.objects.all(), [f"{vip.id}:true"])
    [ana] = with_values(blind, Customer, list(Customer.objects.all()))
    assert ana.field_values == {}
