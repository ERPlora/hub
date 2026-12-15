"""What the groups apply to (MODIFIER-F05): the list of links and one link, leaving out what Inventory deleted."""

import uuid

import pytest
from live.errors import NotFound

from .conftest import GENERIC, HUB_DB, group, link, make_category, make_product, run

pytestmark = HUB_DB


def test_a_link_by_its_id_says_its_group_and_what_it_hangs_from():
    group("Sauces")
    to_product = link("Sauces", product_id=str(make_product("Burger", tax=GENERIC).id))
    to_category = link("Sauces", category_id=str(make_category("Mains").id))
    assert run("modifier.link.get", {"id": str(to_product.id)}, role="hub_employee").label == "Sauces · Burger"
    assert run("modifier.link.get", {"id": str(to_category.id)}).label == "Sauces · Mains"
    # By the group and the target too, as every reference of the app.
    assert run("modifier.link.get", {"group": "Sauces", "product": "Burger"}).id == to_product.id
    assert run("modifier.link.get", {"group": "Sauces", "category": "Mains"}).id == to_category.id
    with pytest.raises(NotFound):
        run("modifier.link.get", {"id": str(uuid.uuid7())})


def test_a_link_to_what_is_deleted_is_not_there():
    group("Sauces")
    burger = make_product("Burger", tax=GENERIC)
    to_product = link("Sauces", product_id=str(burger.id))
    assert run("modifier.link.get", {"id": str(to_product.id)}).label == "Sauces · Burger"
    run("inventory.product.delete", {"product": "Burger"})
    with pytest.raises(NotFound):
        run("modifier.link.get", {"id": str(to_product.id)})


def test_the_links_of_a_group_name_their_target_and_leave_out_what_is_deleted():
    group("Sauces")
    group("Extras")
    burger = make_product("Burger", "BUR-01")
    fries = make_product("Fries", "FRI-01")
    mains = make_category("Mains")
    link("Sauces", product_id=str(fries.id))
    link("Sauces", category_id=str(mains.id))
    link("Sauces", product_id=str(burger.id))
    link("Extras", product_id=str(burger.id))

    page = run("modifier.link.list", {"group": "Sauces"}, role="hub_employee")
    # By what it names: Burger, Fries, Mains.
    assert [
        (row.target_kind, row.product_name or row.category_name) for row in page.rows
    ] == [
        ("product", "Burger"),
        ("product", "Fries"),
        ("category", "Mains"),
    ]
    assert page.rows[0].product_sku == "BUR-01"
    assert run("modifier.link.list", {"product_id": str(burger.id)}).total == 2
    assert run("modifier.link.list", {"category_id": str(mains.id)}).total == 1
    run("inventory.product.delete", {"id": str(fries.id)})
    assert [
        row.product_name for row in run("modifier.link.list", {"group": "Sauces"}).rows
    ] == ["Burger", None]


def test_the_catalog_lists_what_is_alive_in_inventory_by_name_marking_what_the_group_applies_to():
    sauces = group("Sauces")
    group("Extras")
    burger, fries, salad = make_product("Burger", "BUR-01"), make_product("fries", "FRI-01"), make_product("Salad", "SAL")
    mains, starters = make_category("Mains"), make_category("Starters")
    link("Sauces", product_id=str(fries.id))
    link("Sauces", category_id=str(starters.id))
    link("Extras", product_id=str(burger.id))
    run("inventory.product.delete", {"id": str(salad.id)})

    catalog = run("modifier.link.catalog", {"group_id": str(sauces.id)}, role="hub_employee")
    assert [(row.name, row.linked) for row in catalog.products] == [("Burger", False), ("fries", True)]
    assert [(row.name, row.linked) for row in catalog.categories] == [("Mains", False), ("Starters", True)]
    assert catalog.products[0].id == burger.id
    assert catalog.categories[0].id == mains.id
    # Two products may share a name, never a SKU: each product says it; a category has none.
    assert [row.sku for row in catalog.products] == ["BUR-01", "FRI-01"]
    assert not hasattr(catalog.categories[0], "sku")


def test_the_catalog_of_no_group_marks_nothing_and_of_a_missing_group_is_a_404():
    group("Sauces")
    burger = make_product("Burger", "BUR-01")
    link("Sauces", product_id=str(burger.id))
    catalog = run("modifier.link.catalog", {})
    assert [(row.name, row.linked) for row in catalog.products] == [("Burger", False)]
    assert catalog.categories == []
    with pytest.raises(NotFound):
        run("modifier.link.catalog", {"group_id": str(uuid.uuid7())})
