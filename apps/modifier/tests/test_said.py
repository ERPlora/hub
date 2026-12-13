"""The reads that find what a write of Modifiers takes by the words a person said, as that write finds it: the group an
option goes in or that is applied, and the product or the category of Inventory a group is applied to. One record fits:
its id and its name; several: the refusal that names them; none: the refusal the write gives; a product or a category
not said finds nothing, since a group is applied to one of the two (hub#3364, BASE-F97)."""

import pytest
from live.context import Scope
from live.errors import Conflict, NotFound, PermissionDenied
from live.operations import INTERNAL, get, registry
from pydantic import ValidationError

from base.tenancy.context import use_hub

from .conftest import HUB_DB, ctx_for, group, make_category, make_product, run

pytestmark = HUB_DB

#: Each read, with words it is asked to find.
SAID = {
    "modifier.group.find": {"group": "Sauces"},
    "modifier.link.product": {"product": "Burger"},
    "modifier.link.category": {"category": "Mains"},
}
READS = tuple(SAID)


def found(read: str, data: dict) -> tuple:
    answer = run(read, data)
    return answer.id, answer.name


def refused(read: str, data: dict) -> str:
    with pytest.raises((Conflict, NotFound)) as refusal:
        run(read, data)
    return refusal.value.code


@pytest.mark.parametrize("read", READS)
def test_each_read_is_no_tool_of_the_assistant_nor_a_route_and_asks_to_see_modifiers(read):
    op = registry[read]
    assert (op.kind, op.ai, op.expose_api, op.permission) == ("query", INTERNAL, False, "modifier.view")


@pytest.mark.parametrize("read", READS)
def test_whoever_may_not_see_modifiers_hears_so_before_anything_is_found(read):
    """The gestoría sees no modifier group: none of these reads tells it which record the words fit."""
    group("Sauces")
    make_product("Burger", "BUR")
    make_category("Mains")
    with pytest.raises(PermissionDenied) as refusal:
        run(read, SAID[read], ctx=ctx_for("hub_accountant"))
    assert refusal.value.permission == "modifier.view"


# ── The group an option goes in, or that is applied ───────────────────────────────────────────────────────────────────


def test_a_group_is_found_by_its_name_part_of_it_or_its_id():
    hot = group("Hot sauces")
    group("Sweet sauces")
    group("Extras")
    read = "modifier.group.find"
    assert found(read, {"group": "hot sauces"}) == (hot.id, "Hot sauces")
    assert found(read, {"group": "hot"}) == (hot.id, "Hot sauces")
    assert found(read, {"group_id": str(hot.id), "group": "extras"}) == (hot.id, "Hot sauces")
    assert refused(read, {"group": "sauces"}) == "modifier.group_ambiguous"
    assert refused(read, {"group": "Doneness"}) == "not_found"


def test_a_group_is_always_said_as_the_write_it_goes_with_needs_one():
    with pytest.raises(ValidationError) as missing:
        get("modifier.group.find").input.model_validate({})
    assert "Say which group" in str(missing.value)


def test_a_group_of_another_business_is_nobody_in_this_one(hub_a, hub_b):
    with use_hub(hub_b):
        theirs = ctx_for(scope=Scope("host", hub_b.slug))
        run("modifier.group.create", {"name": "Sauces"}, ctx=theirs)
        assert run("modifier.group.find", {"group": "sauc"}, ctx=theirs).name == "Sauces"  # positive control
    with use_hub(hub_a), pytest.raises(NotFound):
        run("modifier.group.find", {"group": "sauc"}, ctx=ctx_for(scope=Scope("host", hub_a.slug)))


# ── The product or the category a group is applied to ─────────────────────────────────────────────────────────────────


def test_the_product_is_found_by_its_sku_or_its_name_and_none_said_finds_nothing():
    calzone = make_product("Calzone", "PIZ")
    pizza = make_product("Pizza", "PZA")
    make_product("Pizza large", "PZG")
    run("inventory.product.delete", {"id": str(make_product("Cold pizza", "PZF").id)})
    read = "modifier.link.product"
    assert found(read, {"product": "piz"}) == (calzone.id, "Calzone")
    assert found(read, {"product": "pizza"}) == (pizza.id, "Pizza")
    assert found(read, {"product_id": str(pizza.id), "product": "calz"}) == (pizza.id, "Pizza")
    assert found(read, {}) == (None, "")
    assert refused(read, {"product": "pizz"}) == "inventory.product_ambiguous"
    # A deleted product takes no group: it is nobody, as for the write.
    assert refused(read, {"product": "Cold pizza"}) == "not_found"


def test_the_category_is_found_by_its_name_and_none_said_finds_nothing():
    desserts = make_category("Desserts")
    make_category("Desserts of the house")
    make_category("Starters")
    read = "modifier.link.category"
    assert found(read, {"category": "desserts"}) == (desserts.id, "Desserts")
    assert found(read, {"category": "start"})[1] == "Starters"
    assert found(read, {"category_id": str(desserts.id), "category": "start"}) == (desserts.id, "Desserts")
    assert found(read, {}) == (None, "")
    assert refused(read, {"category": "dess"}) == "inventory.category_ambiguous"
    assert refused(read, {"category": "Drinks"}) == "not_found"
