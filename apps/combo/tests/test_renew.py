"""Changing the dishes of a menu for the ones read in a photo of today's menu (WORKBOOK COMBO-F20): in each course the
photo names, the choices not marked always on the menu that it does not name go and the products it names that the
course did not offer come in, last and in the photo's order, a dish Inventory does not have created there first; the
marked ones, and the courses the photo does not name, stay as they were. All of it or nothing."""

import pytest
from live.errors import Conflict, InvalidPayload, PermissionDenied

from apps.combo.models import ChoiceOption, Combo
from apps.flow.tests.test_api import post
from apps.inventory.models import Product
from base.tenancy.context import use_hub

from .conftest import FOOD, A, B, HUB_DB, ctx_for, events, make_combo, make_group, make_option, make_product, run

pytestmark = HUB_DB


def today():
    """Starters: lentils, salad (always on the menu, +0,50 €); Mains: hake (+2 €, sold out today), chicken; Dessert:
    flan. The catalogue also has gazpacho, onion soup and beef steak."""
    menu = make_combo("Menu of the day", price=1350)
    starters, mains, dessert = make_group(menu, "Starters"), make_group(menu, "Mains"), make_group(menu, "Dessert")
    make_option(starters, make_product("Lentils", sku="LEN"))
    make_option(starters, make_product("Salad", sku="SAL"), price_delta=50, always_on_menu=True)
    make_option(mains, make_product("Hake", sku="HAK"), price_delta=200, is_available=False)
    make_option(mains, make_product("Chicken", sku="CHK"))
    make_option(dessert, make_product("Flan", sku="FLA"))
    for name, sku in (("Gazpacho", "GAZ"), ("Onion soup", "SOU"), ("Beef steak", "STK")):
        make_product(name, sku=sku)
    return menu


def offered(menu: Combo) -> dict:
    """Each course's choices, in order: (SKU, supplement, offered today, always on the menu)."""
    return {
        group.name: [
            (option.product.sku, option.price_delta, option.is_available, option.always_on_menu)
            for option in group.options.order_by("sort_order", "id").select_related("product")
        ]
        for group in menu.groups.order_by("sort_order")
    }


def renew(**data):
    return run("combo.combo.renew", {"combo": "Menu of the day", **data})


def test_each_course_of_the_photo_keeps_its_marked_choices_and_takes_the_photo_s_dishes():
    menu = today()

    out = renew(courses=[
        {"group": "starters", "products": ["Gazpacho", "onion soup"]},
        {"group": "Mains", "products": ["hake", "Beef steak"]},
    ])

    assert offered(menu) == {
        "Starters": [("SAL", 50, True, True), ("GAZ", 0, True, False), ("SOU", 0, True, False)],
        "Mains": [("HAK", 200, False, False), ("STK", 0, True, False)],
        "Dessert": [("FLA", 0, True, False)],
    }
    assert [group.name for group in out.groups] == ["Starters", "Mains", "Dessert"]


def test_each_choice_that_goes_and_each_that_comes_in_is_announced():
    menu = today()
    lentils = ChoiceOption.objects.get(product__sku="LEN")

    renew(courses=[{"group": "Starters", "products": ["Gazpacho", "Salad"]}])

    gazpacho = ChoiceOption.objects.get(product__sku="GAZ")
    assert events("combo.option.deleted") == [
        {"id": str(lentils.id), "group_id": str(lentils.group_id), "combo_id": str(menu.id),
         "product_id": str(lentils.product_id)},
    ]
    assert events("combo.option.created") == [
        {"id": str(gazpacho.id), "group_id": str(gazpacho.group_id), "combo_id": str(menu.id),
         "product_id": str(gazpacho.product_id)},
    ]
    assert events("combo.combo.updated") == []


def test_the_photo_s_closed_price_changes_the_menu_s_and_says_so():
    menu = today()

    renew(courses=[{"group": "Mains", "products": ["Chicken"]}], price=1450)

    menu.refresh_from_db()
    assert menu.price == 1450
    assert [event["id"] for event in events("combo.combo.updated")] == [str(menu.id)]


def test_a_dish_inventory_does_not_have_is_created_there_and_comes_in_in_the_photo_s_order():
    """Sold only inside the menu, at its closed price: no price of its own, the menu's rate and off the web page."""
    menu = today()

    renew(courses=[
        {"group": "Starters", "products": ["Cold almond soup", "Gazpacho"]},
        {"group": "Mains", "products": ["Grilled squid"]},
    ])

    soup, squid = Product.objects.get(name="Cold almond soup"), Product.objects.get(name="Grilled squid")
    assert offered(menu) == {
        "Starters": [("SAL", 50, True, True), (soup.sku, 0, True, False), ("GAZ", 0, True, False)],
        "Mains": [(squid.sku, 0, True, False)],
        "Dessert": [("FLA", 0, True, False)],
    }
    assert {(dish.price, dish.tax_category.key, dish.unit, dish.is_active, dish.show_on_website)
            for dish in (soup, squid)} == {(0, FOOD, "ud", True, False)}
    assert [event["id"] for event in events("inventory.product.created")] == [str(soup.id), str(squid.id)]


def test_a_new_dish_said_in_two_courses_and_with_other_capitals_is_created_once():
    menu = today()

    renew(courses=[
        {"group": "Starters", "products": ["Pisto", "PISTO"]},
        {"group": "Mains", "products": ["pisto"]},
    ])

    pisto = Product.objects.get(name="Pisto")
    assert offered(menu)["Starters"] == [("SAL", 50, True, True), (pisto.sku, 0, True, False)]
    assert offered(menu)["Mains"] == [(pisto.sku, 0, True, False)]
    assert len(events("inventory.product.created")) == 1


def test_a_dish_inventory_has_is_found_without_minding_capitals_or_accents_and_none_is_created():
    menu = today()
    make_product("Crema de calabacín", sku="CRE")

    renew(courses=[{"group": "Starters", "products": ["CREMA DE CALABACIN"]}])

    assert offered(menu)["Starters"] == [("SAL", 50, True, True), ("CRE", 0, True, False)]
    assert events("inventory.product.created") == []


def test_a_dish_like_one_inventory_has_is_asked_about_and_nothing_is_created():
    """«Onion soupe» is most likely «Onion soup» read wrong: it is asked about, never made up as a new product."""
    menu = today()
    before = offered(menu)

    with pytest.raises(InvalidPayload) as caught:
        renew(courses=[{"group": "Starters", "products": ["Onion soupe", "Cold almond soup"]}])

    assert caught.value.message == (
        "These dishes are not in Inventory: Onion soupe. Create them first or say what they are called there. Similar "
        "names there: Onion soup."
    )
    assert offered(menu) == before
    assert not Product.objects.filter(name="Cold almond soup").exists()


def test_whoever_cannot_add_products_hears_every_dish_inventory_lacks_and_nothing_changes():
    menu = today()
    before = offered(menu)

    with pytest.raises(InvalidPayload) as caught:
        run("combo.combo.renew", {"combo": "Menu of the day", "courses": [
            {"group": "Starters", "products": ["Gazpacho", "Cold almond soup"]},
            {"group": "Mains", "products": ["Grilled squid"]},
        ]}, ctx_for(permissions={"combo.view", "combo.manage"}))

    assert caught.value.code == "combo.dishes_not_found"
    assert caught.value.message == (
        "These dishes are not in Inventory: Cold almond soup, Grilled squid. Create them first or say what they are "
        "called there."
    )
    assert offered(menu) == before
    assert events("combo.option.deleted") == []


def test_a_takeaway_menu_without_a_rate_of_its_own_cannot_create_a_dish_and_says_which():
    menu = make_combo("Menu of the day", supply_kind="goods")
    make_group(menu, "Sandwich")

    with pytest.raises(InvalidPayload) as caught:
        renew(courses=[{"group": "Sandwich", "products": ["Tuna sandwich"]}])

    assert caught.value.code == "combo.dishes_not_found"
    assert not Product.objects.filter(name="Tuna sandwich").exists()


def test_a_course_the_menu_does_not_have_is_refused_and_nothing_changes():
    menu = today()
    before = offered(menu)

    with pytest.raises(InvalidPayload) as caught:
        renew(courses=[{"group": "Starters", "products": ["Gazpacho"]}, {"group": "Coffee", "products": ["Flan"]}])

    assert caught.value.fields == {"courses": "That course does not exist in this menu."}
    assert offered(menu) == before


def test_a_course_that_would_pass_forty_choices_with_the_ones_that_stay_is_refused():
    menu = make_combo("Menu of the day")
    course = make_group(menu, "Starters")
    for name in ("Salad", "Bread"):
        make_option(course, make_product(name), always_on_menu=True)
    names = [make_product(f"Dish {number}").name for number in range(39)]

    with pytest.raises(Conflict) as caught:
        renew(courses=[{"group": "Starters", "products": names}])

    assert caught.value.code == "combo.too_many_options"
    assert course.options.count() == 2


def test_a_dish_said_twice_in_a_course_comes_in_once():
    menu = today()

    renew(courses=[{"group": "Dessert", "products": ["Gazpacho", "gazpacho", "GAZ"]}])

    assert offered(menu)["Dessert"] == [("GAZ", 0, True, False)]


def test_a_course_the_photo_lists_twice_takes_the_dishes_of_both_mentions():
    menu = today()

    renew(courses=[
        {"group": "Starters", "products": ["Gazpacho"]},
        {"group": "starters", "products": ["Gazpacho", "Onion soup"]},
    ])

    assert offered(menu)["Starters"] == [("SAL", 50, True, True), ("GAZ", 0, True, False), ("SOU", 0, True, False)]
    assert len(events("combo.option.deleted")) == 1


def test_a_deactivated_dish_is_refused_and_nothing_changes():
    menu = today()
    make_product("Paella", sku="PAE", is_active=False)
    before = offered(menu)

    with pytest.raises(Conflict) as caught:
        renew(courses=[{"group": "Starters", "products": ["Gazpacho", "Paella"]}])

    assert caught.value.code == "combo.product_inactive"
    assert offered(menu) == before


def test_an_employee_cannot_change_the_dishes():
    today()

    with pytest.raises(PermissionDenied):
        run("combo.combo.renew", {"combo": "Menu of the day", "courses": [{"group": "Mains", "products": ["Chicken"]}]},
            ctx_for("hub_employee"))


def test_changing_the_dishes_in_business_b_leaves_business_a_s_menu_as_it_was(hub_b):
    menu = today()
    before = offered(menu)
    with use_hub(hub_b):
        theirs = make_combo("Menu of the day")
        make_group(theirs, "Starters")
        make_product("Gazpacho", sku="GAZ")
        run("combo.combo.renew", {"combo": "Menu of the day", "courses": [{"group": "Starters", "products": ["GAZ"]}]},
            ctx_for(scope=B))
        assert offered(theirs) == {"Starters": [("GAZ", 0, True, False)]}

    assert offered(menu) == before


def test_a_dish_created_from_business_b_s_photo_is_b_s_alone(hub_b):
    today()
    with use_hub(hub_b):
        make_group(make_combo("Menu of the day"), "Starters")
        run("combo.combo.renew", {"combo": "Menu of the day", "courses": [{"group": "Starters", "products": ["Pisto"]}]},
            ctx_for(scope=B))
        assert Product.objects.filter(name="Pisto").count() == 1

    assert not Product.objects.filter(name="Pisto").exists()


def test_an_integration_changes_the_dishes_through_the_api(client, make_user):
    menu = today()
    client.force_login(make_user("boss", host=A.key, role="hub_admin"))

    answer = post(client, "/combo/combos/renew", {"combo_id": str(menu.id), "courses": [
        {"group": "Mains", "products": ["Beef steak"]},
    ]})

    assert answer.status_code == 200
    assert [option["product_name"] for option in answer.json()["groups"][1]["options"]] == ["Beef steak"]
