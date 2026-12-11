"""The reads that find what a write of Kitchen takes by the words a person said, as that write finds it: the product or
the category of Inventory a route sends to a station or takes away, and the products of the dishes of a ticket made by
hand. One record fits: its id and its name; several: the refusal that names them; none: the refusal the write gives; a
product or a category not said finds nothing, since a route takes one of the two and a dish may be free text
(hub#3364, KITCHEN-F04, KITCHEN-F23, BASE-F97)."""

import pytest
from live.context import Scope, system_context
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, registry

from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, ctx_for, run

pytestmark = HUB_DB

#: Each read, with words it is asked to find.
SAID = {
    "kitchen.product.find": {"product": "Burger"},
    "kitchen.category.find": {"category": "Mains"},
    "kitchen.product.find_all": {"items": [{"product": "Burger"}]},
}
READS = tuple(SAID)


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return answer.id, answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data)
    return refusal.value.code


def dishes(*items: dict) -> tuple:
    answer = run("kitchen.product.find_all", {"items": list(items)})
    return answer.ids, answer.names


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route_and_asks_to_see_the_kitchen(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api, op.permission) == ("query", INTERNAL, False, "kitchen.view_ticket")


@pytest.mark.parametrize("read", READS)
def test_whoever_may_not_see_the_kitchen_hears_so_before_anything_is_found(read, product, category):
    """The gestoría sees no kitchen: none of these reads tells it which product or category the words fit."""
    product("Burger")
    category("Mains")
    with pytest.raises(PermissionDenied) as refusal:
        run(read, SAID[read], ctx=ctx_for("hub_accountant"))
    assert refusal.value.permission == "kitchen.view_ticket"


@pytest.mark.parametrize("read", READS)
def test_a_cook_who_sees_the_kitchen_finds_what_the_words_fit(read, product, category):
    """Positive control of the permission: an employee makes tickets by hand, so the card of one reads its dishes."""
    product("Burger")
    category("Mains")
    assert run(read, SAID[read], ctx=ctx_for("hub_employee"))


# ── The product of a route or of a dish ───────────────────────────────────────────────────────────────────────────────


def test_the_product_is_found_by_its_exact_name_its_sku_or_part_of_its_name_and_none_said_finds_nothing(product):
    calzone = product("Calzone", "PIZ")
    pizza = product("Pizza", "PZA")
    product("Pizza large", "PZG")
    read = "kitchen.product.find"
    assert found(read, {"product": "pizza"}) == (pizza.id, "Pizza")
    assert found(read, {"product": "piz"}) == (calzone.id, "Calzone")
    assert found(read, {"product": "calz"}) == (calzone.id, "Calzone")
    assert found(read, {"product_id": str(pizza.id), "product": "calz"}) == (pizza.id, "Pizza")
    assert found(read, {}) == (None, "")


def test_a_product_several_fit_or_none_does_is_refused_as_the_write_refuses_it(product):
    product("Pizza", "PZA")
    product("Pizza large", "PZG")
    gone = product("Cold soup", "SOU")
    run("inventory.product.delete", {"id": str(gone.id)}, system_context(A))
    read = "kitchen.product.find"
    assert refused(read, {"product": "pizz"}) == "kitchen.product_ambiguous"
    assert refused(read, {"product": "Paella"}) == "kitchen.product_not_found"
    # A product Inventory deleted goes to no station: it is nobody, as for the write.
    assert refused(read, {"product": "Cold soup"}) == "kitchen.product_not_found"
    assert refused(read, {"product_id": str(gone.id)}) == "kitchen.product_not_found"


# ── The category of a route ───────────────────────────────────────────────────────────────────────────────────────────


def test_the_category_is_found_by_its_name_or_part_of_it_and_none_said_finds_nothing(category):
    desserts = category("Desserts")
    category("Desserts of the house")
    starters = category("Starters")
    read = "kitchen.category.find"
    assert found(read, {"category": "desserts"}) == (desserts.id, "Desserts")
    assert found(read, {"category": "start"}) == (starters.id, "Starters")
    assert found(read, {"category_id": str(desserts.id), "category": "start"}) == (desserts.id, "Desserts")
    assert found(read, {}) == (None, "")
    assert refused(read, {"category": "dess"}) == "kitchen.category_ambiguous"
    assert refused(read, {"category": "Drinks"}) == "kitchen.category_not_found"


# ── The products of the dishes of a ticket made by hand ───────────────────────────────────────────────────────────────


def test_the_dishes_name_their_products_in_order_and_a_free_text_dish_names_none(product):
    burger = product("Burger", "BUR")
    fries = product("Fries", "FRI")
    said = dishes({"product": "fri"}, {"name": "Staff omelette"}, {"product_id": str(burger.id), "product": "fri"})
    assert said == ([fries.id, burger.id], ["Fries", "Burger"])
    assert dishes({"name": "Staff omelette"}) == ([], [])


def test_a_dish_whose_product_several_fit_or_none_does_is_refused_as_the_write_refuses_it(product):
    product("Pizza", "PZA")
    product("Pizza large", "PZG")
    product("Fries", "FRI")
    read = "kitchen.product.find_all"
    assert refused(read, {"items": [{"product": "fri"}, {"product": "pizz"}]}) == "kitchen.product_ambiguous"
    assert refused(read, {"items": [{"product": "fri"}, {"product": "Paella"}]}) == "kitchen.product_not_found"


# ── Each business in its own database ─────────────────────────────────────────────────────────────────────────────────


def test_a_product_or_a_category_of_another_business_is_nobody_in_this_one(hub_a, hub_b):
    theirs = system_context(Scope("host", hub_b.slug))
    with use_hub(hub_b):
        run("inventory.product.create", {"name": "Burger", "sku": "BUR", "price": 900, "tax_category_key": "restaurant.food"}, theirs)
        run("inventory.category.create", {"name": "Mains"}, theirs)
        in_b = ctx_for(scope=Scope("host", hub_b.slug))
        assert run("kitchen.product.find", {"product": "burg"}, ctx=in_b).name == "Burger"  # positive control
        assert run("kitchen.category.find", {"category": "main"}, ctx=in_b).name == "Mains"
    in_a = ctx_for(scope=Scope("host", hub_a.slug))
    with use_hub(hub_a):
        with pytest.raises(NotFound):
            run("kitchen.product.find", {"product": "burg"}, ctx=in_a)
        with pytest.raises(NotFound):
            run("kitchen.category.find", {"category": "main"}, ctx=in_a)
