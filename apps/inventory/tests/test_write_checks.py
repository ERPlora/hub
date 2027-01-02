"""A write of Inventory through the assistant draws no card for a product or a category the business does not have.

Asked for the dishes of a set menu, the model looked a product up by asking to change it («change the product
croquetas», with no change at all), and the person saw the card «Change in Inventory: croquetas» of a product the
business does not have; it failed only after their yes (hub#2295). Every write of Inventory that names a product or a
category checks it before its card, as the writes of Menus do: one the business does not have, or a name several fit,
draws no card, and the model hears which one to look it up or ask (INVENTORY-F02, BASE-F97).
"""


import pytest
from django.apps import apps
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import get, registry

from apps.inventory.models import Category, Product, ProductCategory
from apps.inventory.tests.conftest import HUB_DB, ctx_for, ctx_with
from base import assistant
from base import cards

pytestmark = HUB_DB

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
    assert (op.kind, op.ai_spec(), op.expose_api) == ("query", None, False)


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


# ── Each check asks for what its writes ask for, never for seeing the products ─────────────────────────────────────────

#: Every permission of Inventory but seeing its products: a role of the business that moves stock and changes products
#: without the products' screen. ``base.view_home`` opens the assistant.
INVENTORY = frozenset(apps.get_app_config("inventory").permissions)
#: Each check, what it reads and the permissions of the writes it serves: any of them lets in, nothing else does.
CHECK_PERMISSIONS = {
    "inventory.product.check": ({"product": "croquettes"}, {"inventory.adjust_stock", "inventory.change_product"}),
    "inventory.product.bulk_check": ({"items": [{"product": "croquettes", "qty": 1}]}, {"inventory.adjust_stock"}),
    "inventory.category.check": ({"category": "start"}, {"inventory.change_product"}),
}


def read_as(name: str, data: dict, ctx):
    read = get(name)
    return read(ctx, read.input.model_validate(data))


@pytest.mark.parametrize("read", CHECK_PERMISSIONS)
def test_each_check_lets_in_whoever_may_make_one_of_its_writes_and_nobody_else(catalogue, read):
    data, permissions = CHECK_PERMISSIONS[read]
    for permission in permissions:
        assert read_as(read, data, ctx_with(permission)), permission
    with pytest.raises(PermissionDenied):
        read_as(read, data, ctx_with(*(INVENTORY - permissions)))
