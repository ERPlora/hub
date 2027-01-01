"""A write of Inventory through the assistant draws no card for a product or a category the business does not have.

Asked for the dishes of a set menu, the model looked a product up by asking to change it («change the product
croquetas», with no change at all), and the person saw the card «Change in Inventory: croquetas» of a product the
business does not have; it failed only after their yes (hub#2295). Every write of Inventory that names a product or a
category checks it before its card, as the writes of Menus do: one the business does not have, or a name several fit,
draws no card, and the model hears which one to look it up or ask (INVENTORY-F02, BASE-F97).
"""

import json

import pytest
from django.apps import apps
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get, registry

from apps.inventory.models import Category, Product, ProductCategory, StockMovement
from apps.inventory.tests.conftest import HUB_DB, ctx_for, ctx_with
from base import assistant
from base import cards
from base.tests.test_assistant_yes_for_its_card import no_card_but_the_model_hears, the_model_hears, turn_as
from base.tests.test_services_assistant import call

pytestmark = HUB_DB

NOT_IN_THE_CATALOGUE = "This product does not exist in this hub."
NO_SUCH_CATEGORY = "This category no longer exists."

#: Each write the assistant offers that names a product the business does not have («croquetas»; its own are the
#: «Home-made croquettes»), with the rest of its data right.
ON_A_MISSING_PRODUCT = {
    "inventory.product.update": {"product": "croquetas", "price": 450},
    "inventory.product.delete": {"product": "croquetas"},
    "inventory.product.set_sold_out": {"product": "croquetas", "sold_out": True},
    "inventory.product.set_image": {"product": "croquetas", "image": ""},
    "inventory.product.print_label": {"product": "croquetas"},
    "inventory.stock.count": {"product": "croquetas", "stock": 3, "reason": "weekly count"},
    "inventory.stock.write_off": {"product": "croquetas", "qty": 1, "reason": "dropped on the floor"},
    "inventory.product_category.add": {"product": "croquetas", "category": "Starters"},
    "inventory.product_category.remove": {"product": "croquetas", "category": "Starters"},
}
#: Each one that names a category the business does not have («Desserts»).
ON_A_MISSING_CATEGORY = {
    "inventory.category.update": {"category": "Desserts", "name": "Sweets"},
    "inventory.category.delete": {"category": "Desserts"},
    "inventory.category.reorder": {"categories": [{"category": "Desserts"}, {"category": "Starters"}]},
    "inventory.product_category.add": {"product": "croquettes", "category": "Desserts"},
    "inventory.product_category.remove": {"product": "croquettes", "category": "Desserts"},
}


@pytest.fixture
def catalogue():
    """The business's «Home-made croquettes», in its category «Starters»."""
    croquettes = Product.objects.create(name="Home-made croquettes", sku="CRO-01", price=850)
    starters = Category.objects.create(name="Starters", slug="starters")
    ProductCategory.objects.create(product=croquettes, category=starters)
    return croquettes, starters


def as_owner(*calls) -> dict:
    return turn_as(ctx_for("hub_admin"), *calls)


def test_changing_a_product_the_business_does_not_have_draws_no_card(catalogue):
    """The call the turn of hub#2295 made, looking the dish up by asking to change it."""
    plan = as_owner(call("inventory.product.update", {"product": "croquetas"}))
    no_card_but_the_model_hears(plan, "not_found")
    assert the_model_hears(plan)["message"] == NOT_IN_THE_CATALOGUE


@pytest.mark.parametrize("write", ON_A_MISSING_PRODUCT)
def test_no_write_draws_a_card_for_a_product_the_business_does_not_have(catalogue, write):
    plan = as_owner(call(write, ON_A_MISSING_PRODUCT[write]))
    no_card_but_the_model_hears(plan, "not_found")
    assert the_model_hears(plan)["message"] == NOT_IN_THE_CATALOGUE


@pytest.mark.parametrize("write", ON_A_MISSING_CATEGORY)
def test_no_write_draws_a_card_for_a_category_the_business_does_not_have(catalogue, write):
    plan = as_owner(call(write, ON_A_MISSING_CATEGORY[write]))
    no_card_but_the_model_hears(plan, "not_found")
    assert the_model_hears(plan)["message"] == NO_SUCH_CATEGORY


def test_a_reception_with_one_product_the_business_does_not_have_draws_no_card(catalogue):
    """All the lines or none, as the reception itself: the model hears which line names no product."""
    lines = [{"product": "croquettes", "qty": 10}, {"product": "croquetas", "qty": 5}]
    plan = as_owner(call("inventory.stock.receive", {"items": lines}))
    no_card_but_the_model_hears(plan, "invalid_field")
    assert the_model_hears(plan)["fields"] == {"items.1.product": NOT_IN_THE_CATALOGUE}
    assert not StockMovement.objects.exists()


def test_a_name_several_products_fit_draws_no_card_and_names_them(catalogue):
    Product.objects.create(name="Ham croquettes", sku="CRO-02", price=900)
    plan = as_owner(call("inventory.product.update", {"product": "croquettes", "price": 450}))
    no_card_but_the_model_hears(plan, "inventory.product_ambiguous")
    assert all(name in the_model_hears(plan)["message"] for name in ("Home-made croquettes", "Ham croquettes"))


@pytest.mark.parametrize(
    ("write", "arguments"),
    [
        ("inventory.product.update", {"product": "croquettes", "price": 450}),
        ("inventory.stock.count", {"product": "croquettes", "stock": 3, "reason": "weekly count"}),
        ("inventory.stock.receive", {"items": [{"product": "croquettes", "qty": 10}]}),
        ("inventory.product_category.remove", {"product": "croquettes", "category": "Starters"}),
        ("inventory.category.update", {"category": "Starters", "name": "First courses"}),
    ],
)
def test_what_the_business_has_said_in_the_persons_words_draws_its_card(catalogue, write, arguments):
    """Control: «croquettes», as the person said it, is the business's «Home-made croquettes»."""
    plan = as_owner(call(write, arguments))
    assert plan["confirm"]["operation"] == write
    assert plan["executed"] == []


def _names_a_record_as_said(op) -> bool:
    """Whether ``op``'s data names a product or a category as a person says it, on itself or on each of its lines."""
    schema = op.input.model_json_schema()
    objects = [schema, *schema.get("$defs", {}).values()]
    return any({"product", "category"} & set(found.get("properties", {})) for found in objects)


def test_every_write_the_assistant_offers_on_a_product_or_a_category_checks_it_before_its_card():
    """A new write of Inventory that names a product or a category by its words gets its check too."""
    writes = {
        name
        for name, op in registry.items()
        if op.app_label == "inventory" and op.kind == "command" and assistant.tools.is_tool(op)
    }
    naming = {name for name in writes if _names_a_record_as_said(registry[name])}
    assert naming == {*ON_A_MISSING_PRODUCT, *ON_A_MISSING_CATEGORY, "inventory.stock.receive"}
    assert {name for name in naming if not cards.check_of(registry[name])} == set()


@pytest.mark.parametrize("read", ["inventory.product.check", "inventory.product.bulk_check", "inventory.category.check", "inventory.category.bulk_check"])
def test_the_checks_are_no_tool_of_the_assistant_nor_a_route(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api) == ("query", INTERNAL, False)


# ── The category a product is put in or taken out of, found as the write finds it ──────────────────────────────────────


def category_check(data: dict, ctx=None):
    read = get("inventory.category.check")
    return read(ctx or ctx_for("hub_admin"), read.input.model_validate(data))


def test_the_category_a_product_is_put_in_is_found_by_the_words_said(catalogue):
    """By its name or the start of it, as putting a product in a category finds it; its id wins over the words."""
    _, starters = catalogue
    found = category_check({"category": "start"})
    assert (found.id, found.name) == (starters.id, "Starters")
    other = Category.objects.create(name="Desserts", slug="desserts")
    assert category_check({"category_id": str(other.id), "category": "start"}).id == other.id


def test_words_several_categories_fit_ask_which_one(catalogue):
    Category.objects.create(name="Starters to share", slug="starters-to-share")
    with pytest.raises(Conflict) as refused:
        category_check({"category": "start"})
    assert refused.value.code == "inventory.category_ambiguous"
    assert all(name in str(refused.value) for name in ("Starters", "Starters to share"))


def test_words_no_category_fits_are_not_found(catalogue):
    with pytest.raises(NotFound) as refused:
        category_check({"category": "Desserts"})
    assert str(refused.value) == NO_SUCH_CATEGORY


def test_whoever_may_put_products_in_categories_hears_the_category_without_seeing_the_category_screen(catalogue):
    """Putting a product in a category asks to change products; a role with that and the products but not the
    categories' screen still gets the card, naming the category the write will use."""
    putter = ctx_with("base.view_home", "inventory.view_product", "inventory.change_product")
    assert category_check({"category": "start"}, putter).name == "Starters"
    plan = turn_as(putter, call("inventory.product_category.remove", {"product": "croquettes", "category": "start"}))
    shown = {field["name"]: field["value"] for field in plan["confirm"]["fields"]}
    assert (shown["product"], shown["category"]) == ("Home-made croquettes", "Starters")


def test_whoever_may_only_see_products_hears_no_category_named_by_a_write_they_may_not_make(catalogue):
    """An employee sees products and categories but may not change them: the write is not theirs, so nothing is checked
    nor named for them."""
    plan = turn_as(ctx_for("hub_employee"), call("inventory.product_category.add", {"product": "croquettes", "category": "start"}))
    assert (plan["confirm"], plan["pending"]) == (None, [])
    assert the_model_hears(plan)["code"] == "not_available"
    assert "Starters" not in json.dumps(plan)


# ── Each check asks for what its writes ask for, never for seeing the products ─────────────────────────────────────────

#: Every permission of Inventory but seeing its products: a role of the business that moves stock and changes products
#: without the products' screen. ``base.view_home`` opens the assistant.
INVENTORY = frozenset(apps.get_app_config("inventory").permissions)
ALL_BUT_SEEING_PRODUCTS = ("base.view_home", *sorted(INVENTORY - {"inventory.view_product"}))
#: Each write that checks what it names before its card, with the data that name «Home-made croquettes» and «Starters».
CHECKED_WRITES = {
    "inventory.stock.count": {"product": "croquettes", "stock": 3, "reason": "weekly count"},
    "inventory.stock.write_off": {"product": "croquettes", "qty": 1, "reason": "dropped on the floor"},
    "inventory.stock.receive": {"items": [{"product": "croquettes", "qty": 10}]},
    "inventory.product_category.add": {"product": "croquettes", "category": "start"},
    "inventory.product_category.remove": {"product": "croquettes", "category": "start"},
}
#: Each check, what it reads and the permissions of the writes it serves: any of them lets in, nothing else does.
CHECK_PERMISSIONS = {
    "inventory.product.check": ({"product": "croquettes"}, {"inventory.adjust_stock", "inventory.change_product"}),
    "inventory.product.bulk_check": ({"items": [{"product": "croquettes", "qty": 1}]}, {"inventory.adjust_stock"}),
    "inventory.category.check": ({"category": "start"}, {"inventory.change_product"}),
}


def read_as(name: str, data: dict, ctx):
    read = get(name)
    return read(ctx, read.input.model_validate(data))


@pytest.mark.parametrize("write", CHECKED_WRITES)
def test_whoever_may_make_the_write_without_seeing_products_gets_its_card_naming_what_it_found(catalogue, write):
    """The write asks to move stock or to change products, not to see them: neither does its check, nor the read inside
    it, and the card names what the words found."""
    plan = turn_as(ctx_with(*ALL_BUT_SEEING_PRODUCTS), call(write, CHECKED_WRITES[write]))
    assert plan["confirm"] is not None, plan["executed"]
    shown = json.dumps(plan["confirm"]["fields"], ensure_ascii=False)
    assert "Home-made croquettes" in shown
    assert ("Starters" in shown) == ("category" in CHECKED_WRITES[write])


@pytest.mark.parametrize("read", CHECK_PERMISSIONS)
def test_each_check_lets_in_whoever_may_make_one_of_its_writes_and_nobody_else(catalogue, read):
    data, permissions = CHECK_PERMISSIONS[read]
    for permission in permissions:
        assert read_as(read, data, ctx_with(permission)), permission
    with pytest.raises(PermissionDenied):
        read_as(read, data, ctx_with(*(INVENTORY - permissions)))
