"""The writes on what a modifier group applies to (MODIFIER-F05, F09): a product or a category of Inventory, the real
app (no doubles)."""

import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import Conflict, NotFound, PermissionDenied

from apps.modifier.models import ModifierLink
from apps.modifier.schemas.links import DropIn
from apps.modifier.services.links import drop_category_links
from base.tenancy.context import current_alias

from .conftest import FOOD, HUB_DB, ctx_for, events, group, link, make_category, make_product, refusal, run

pytestmark = HUB_DB


def test_linking_a_group_to_a_product_by_its_sku_and_to_a_category_by_its_name():
    sauces = group("Sauces")
    burger = make_product("Burger", "BUR-01")
    mains = make_category("Mains")
    by_product = run("modifier.link.attach", {"group": "Sauces", "product": "bur-01"})
    assert (
        by_product.target_kind,
        by_product.product_id,
        by_product.product_name,
        by_product.product_sku,
    ) == (
        "product",
        burger.id,
        "Burger",
        "BUR-01",
    )
    by_category = run(
        "modifier.link.attach", {"group_id": str(sauces.id), "category": "Mains"}
    )
    assert (
        by_category.target_kind,
        by_category.category_id,
        by_category.category_name,
        by_category.product_id,
    ) == (
        "category",
        mains.id,
        "Mains",
        None,
    )
    assert events("modifier.link.attached") == [
        {
            "id": str(by_product.id),
            "group_id": str(sauces.id),
            "product_id": str(burger.id),
            "category_id": None,
        },
        {
            "id": str(by_category.id),
            "group_id": str(sauces.id),
            "product_id": None,
            "category_id": str(mains.id),
        },
    ]
    assert ModifierLink.objects.get(pk=by_product.id).created_by == "tester"


def test_the_same_link_twice_is_a_409():
    group("Sauces")
    make_product("Burger", "BUR-01")
    run("modifier.link.attach", {"group": "Sauces", "product": "BUR-01"})
    with pytest.raises(Conflict) as error:
        run("modifier.link.attach", {"group": "Sauces", "product": "Burger"})
    assert refusal(error) == (
        "Conflict",
        "modifier.link_exists",
        {"__all__": "This group already applies there."},
    )


def test_a_deleted_or_unknown_product_or_category_cannot_be_linked():
    group("Sauces")
    burger = make_product("Burger", "BUR-01")
    run("inventory.product.delete", {"id": str(burger.id)})
    with pytest.raises(NotFound) as error:
        run("modifier.link.attach", {"group": "Sauces", "product_id": str(burger.id)})
    assert error.value.message == "This product does not exist in this hub."
    with pytest.raises(NotFound):
        run("modifier.link.attach", {"group": "Sauces", "category": "Nowhere"})


def test_detaching_by_the_link_or_by_the_group_and_the_target():
    sauces = group("Sauces")
    burger = make_product("Burger", "BUR-01")
    mains = make_category("Mains")
    by_product = run("modifier.link.attach", {"group": "Sauces", "product": "BUR-01"})
    by_category = run("modifier.link.attach", {"group": "Sauces", "category": "Mains"})
    assert run("modifier.link.detach", {"id": str(by_product.id)}).id == by_product.id
    assert (
        run(
            "modifier.link.detach", {"group": "Sauces", "category_id": str(mains.id)}
        ).id
        == by_category.id
    )
    assert ModifierLink.objects.count() == 0
    assert events("modifier.link.detached") == [
        {
            "id": str(by_product.id),
            "group_id": str(sauces.id),
            "product_id": str(burger.id),
            "category_id": None,
        },
        {
            "id": str(by_category.id),
            "group_id": str(sauces.id),
            "product_id": None,
            "category_id": str(mains.id),
        },
    ]
    # It can be linked again afterwards; detaching what is not linked is a 404.
    run("modifier.link.attach", {"group": "Sauces", "product": "BUR-01"})
    with pytest.raises(NotFound) as error:
        run("modifier.link.detach", {"group": "Sauces", "category": "Mains"})
    assert error.value.message == "This group does not apply there."


def test_the_reactions_are_the_platforms_only():
    with pytest.raises(PermissionDenied):
        run(
            "modifier.link.drop_product",
            {"id": str(uuid.uuid7())},
            ctx=ctx_for("hub_owner"),
        )
    with pytest.raises(PermissionDenied):
        drop_category_links(ctx_for("hub_owner"), DropIn(id=uuid.uuid7()))


def test_a_product_with_its_food_tax_is_still_linkable_whatever_its_category():
    group("Sauces")
    make_product("Paella", "PAE", tax=FOOD)
    assert (
        run("modifier.link.attach", {"group": "Sauces", "product": "PAE"}).product_sku
        == "PAE"
    )


def _links(group_name: str) -> set[tuple]:
    return {
        (link.product.name if link.product else None, link.category.name if link.category else None)
        for link in ModifierLink.objects.filter(group__name=group_name).select_related("product", "category")
    }


def test_replacing_links_what_the_lists_name_and_gives_back_the_group():
    sauces = group("Sauces")
    burger, fries = make_product("Burger", "BUR-01"), make_product("Fries", "FRI-01")
    mains = make_category("Mains")
    replaced = run(
        "modifier.link.replace",
        {"group": "Sauces", "product_ids": [str(burger.id), str(fries.id)], "category_ids": [str(mains.id)]},
    )
    assert (replaced.id, replaced.name, replaced.link_count) == (sauces.id, "Sauces", 3)
    assert _links("Sauces") == {("Burger", None), ("Fries", None), (None, "Mains")}
    assert sorted(events("modifier.link.attached"), key=str) == sorted(
        [
            {"id": str(link.id), "group_id": str(sauces.id), "product_id": product, "category_id": category}
            for link, product, category in (
                (ModifierLink.objects.get(product=burger.id), str(burger.id), None),
                (ModifierLink.objects.get(product=fries.id), str(fries.id), None),
                (ModifierLink.objects.get(category=mains.id), None, str(mains.id)),
            )
        ],
        key=str,
    )
    assert {link.created_by for link in ModifierLink.objects.all()} == {"tester"}


def test_replacing_keeps_what_stays_lets_go_what_is_left_out_and_links_what_is_new():
    sauces = group("Sauces")
    burger, fries = make_product("Burger", "BUR-01"), make_product("Fries", "FRI-01")
    mains, starters = make_category("Mains"), make_category("Starters")
    kept = link("Sauces", product_id=str(burger.id))
    dropped = link("Sauces", category_id=str(mains.id))
    other = link(group("Extras").name, product_id=str(fries.id))
    run(
        "modifier.link.replace",
        {"group_id": str(sauces.id), "product_ids": [str(burger.id), str(fries.id)], "category_ids": [str(starters.id)]},
    )
    assert _links("Sauces") == {("Burger", None), ("Fries", None), (None, "Starters")}
    # What stays is the same link: neither let go nor made again.
    assert ModifierLink.objects.filter(pk=kept.id).exists()
    assert ModifierLink.objects.filter(pk=other.id).exists()
    assert events("modifier.link.detached") == [
        {"id": str(dropped.id), "group_id": str(sauces.id), "product_id": None, "category_id": str(mains.id)}
    ]
    made = [event["product_id"] or event["category_id"] for event in events("modifier.link.attached")[3:]]
    assert sorted(made) == sorted([str(fries.id), str(starters.id)])


def test_replacing_with_both_lists_empty_lets_the_group_go_from_everything():
    group("Sauces")
    link("Sauces", product_id=str(make_product("Burger", "BUR-01").id))
    link("Sauces", category_id=str(make_category("Mains").id))
    assert run("modifier.link.replace", {"group": "Sauces"}).link_count == 0
    assert _links("Sauces") == set()
    assert len(events("modifier.link.detached")) == 2


def test_an_id_said_twice_is_linked_once():
    group("Sauces")
    burger = make_product("Burger", "BUR-01")
    replaced = run("modifier.link.replace", {"group": "Sauces", "product_ids": [str(burger.id), str(burger.id)]})
    assert replaced.link_count == 1


def test_a_deleted_or_unknown_target_changes_nothing():
    group("Sauces")
    burger, fries = make_product("Burger", "BUR-01"), make_product("Fries", "FRI-01")
    link("Sauces", product_id=str(burger.id))
    run("inventory.product.delete", {"id": str(fries.id)})
    with pytest.raises(NotFound) as error:
        run("modifier.link.replace", {"group": "Sauces", "product_ids": [str(fries.id)]})
    assert error.value.message == "This product does not exist in this hub."
    with pytest.raises(NotFound) as error:
        run("modifier.link.replace", {"group": "Sauces", "category_ids": [str(uuid.uuid7())]})
    assert error.value.message == "This category no longer exists."
    # Nothing was let go on the way: the whole replacement is one transaction.
    assert _links("Sauces") == {("Burger", None)}
    assert events("modifier.link.detached") == []


def test_a_link_to_what_inventory_deleted_is_left_for_its_notice():
    group("Sauces")
    burger = make_product("Burger", "BUR-01")
    dead = link("Sauces", product_id=str(burger.id))
    run("inventory.product.delete", {"id": str(burger.id)})
    assert run("modifier.link.replace", {"group": "Sauces"}).link_count == 0
    # Inventory's notice lets it go (MODIFIER-F09), with its own event: the replacement does not touch it.
    assert ModifierLink.objects.filter(pk=dead.id).exists()
    assert events("modifier.link.detached") == []


def test_only_whoever_manages_replaces_and_a_missing_group_is_a_404():
    group("Sauces")
    with pytest.raises(PermissionDenied):
        run("modifier.link.replace", {"group": "Sauces"}, role="hub_employee")
    with pytest.raises(NotFound):
        run("modifier.link.replace", {"group_id": str(uuid.uuid7())})


def test_a_replacement_holds_what_it_names_in_the_order_of_their_ids_whatever_order_they_come_in():
    """A sale's stock movement locks its products in the order of their ids: a replacement holding them in the order
    the person marked them could wait for it in a circle (a deadlock)."""
    group("Sauces")
    first, second = make_product("Burger", "BUR-01"), make_product("Fries", "FRI-01")
    mains, starters = make_category("Mains"), make_category("Starters")
    with CaptureQueriesContext(connections[current_alias()]) as queries:
        run(
            "modifier.link.replace",
            {
                "group": "Sauces",
                "product_ids": [str(second.id), str(first.id), str(second.id)],
                "category_ids": [str(starters.id), str(mains.id)],
            },
        )
    held = [query["sql"] for query in queries.captured_queries if "FOR KEY SHARE" in query["sql"]]
    # The statements carry each id as Postgres reads it, its hex digits.
    named = {first.id.hex: "first", second.id.hex: "second", mains.id.hex: "mains", starters.id.hex: "starters"}
    in_order = [next(name for key, name in named.items() if key in sql) for sql in held]
    expected = [named[key.hex] for key in sorted([first.id, second.id])]
    expected += [named[key.hex] for key in sorted([mains.id, starters.id])]
    assert in_order == expected
