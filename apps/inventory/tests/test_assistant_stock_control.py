"""What the assistant reads of the stock control of a product and of the business (INVENTORY-F19, F20): beside the yes
or no, its name in the person's language. With the datum in English alone (``track_stock: true``) the assistant
translated it by itself and once and again wrote it with a word of another alphabet (hub#2237)."""

import dataclasses
import json

import pytest
from live.operations import get

from apps.inventory.models import Settings
from base.tests.test_assistant_yes_for_its_card import turn_as, yes_to_its_card
from base.tests.test_services_assistant import call

from .conftest import HUB_DB, ctx_for, product

pytestmark = HUB_DB

NAMES = {
    "es": {"true": "Control de stock: activado", "false": "Control de stock: desactivado"},
    "en": {"true": "Stock control: on", "false": "Stock control: off"},
}


@pytest.fixture(params=["es", "en"])
def person(request, make_user):
    return dataclasses.replace(ctx_for(actor=make_user("admin")), language=request.param)


def heard(plan: dict) -> dict:
    """What the model reads of the tool the turn ``plan`` ran."""
    return json.loads(plan["append"][0]["content"])


def named(person, *values: str) -> dict:
    return {value: NAMES[person.language][value] for value in values}


def test_a_product_created_from_its_card_says_its_stock_control_by_its_name(person):
    asked = {"name": "Croquetas", "price": 600, "cost": 200, "tax_category_key": "restaurant.food"}
    created = heard(yes_to_its_card(person, "inventory.product.create", {**asked, "track_stock": True, "initial_stock": "12"}))
    assert (created["track_stock"], created["tracks_stock"]) == (True, True)
    assert created["screen_names"]["track_stock"] == named(person, "true")
    assert created["screen_names"]["tracks_stock"] == named(person, "true")


def test_a_product_changed_from_its_card_says_it_too(person):
    product("Croquetas", track_stock=True)
    changed = heard(yes_to_its_card(person, "inventory.product.update", {"product": "Croquetas", "track_stock": False}))
    assert changed["screen_names"]["track_stock"] == named(person, "false")
    assert changed["screen_names"]["tracks_stock"] == named(person, "false")


def test_a_product_that_follows_the_business_says_the_control_that_applies_to_it(person):
    product("Croquetas", track_stock=None)
    read = heard(turn_as(person, call("inventory.product.get", {"product": "Croquetas"})))
    assert read["track_stock"] is None
    assert "track_stock" not in read["screen_names"]
    assert read["screen_names"]["tracks_stock"] == named(person, "true")


def test_a_list_names_each_of_the_two_once_however_many_products_have_it(person):
    for name, own in (("Ana", True), ("Bea", True), ("Carla", False)):
        product(name, track_stock=own)
    listed = heard(turn_as(person, call("inventory.product.list", {})))
    assert [row["track_stock"] for row in listed["rows"]] == [True, True, False]
    assert listed["screen_names"]["rows.track_stock"] == named(person, "true", "false")
    assert listed["screen_names"]["rows.tracks_stock"] == named(person, "true", "false")


@pytest.mark.parametrize("on", [True, False], ids=["on", "off"])
def test_the_settings_say_the_stock_control_of_the_business_by_its_name(person, on):
    Settings.objects.create(track_stock=on)
    value = str(on).lower()
    read = heard(turn_as(person, call("inventory.config.get", {})))
    assert read["screen_names"] == {"track_stock": named(person, value)}
    changed = heard(yes_to_its_card(person, "inventory.config.update", {"low_stock_threshold": 12}))
    assert changed["low_stock_threshold"] == 12
    assert changed["screen_names"] == {"track_stock": named(person, value)}


def test_what_a_screen_or_the_public_api_reads_is_the_same_as_before(person):
    product("Croquetas", track_stock=True)
    op = get("inventory.product.get")
    answer = op(person, op.input(product="Croquetas")).model_dump(mode="json")
    assert "screen_names" not in answer
    assert (answer["track_stock"], answer["tracks_stock"]) == (True, True)
