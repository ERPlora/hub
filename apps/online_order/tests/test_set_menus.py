"""The set menus the order page offers, at the prices the customer pays, and the tax category a dish's options are
charged at: the dish's own on the menu, or else that of the set menu that offers it."""

import pytest
from live.errors import NotFound

from apps.combo.tests.conftest import FOOD
from apps.online_order.queries import menu_reader
from apps.online_order.queries.set_menus import offered_menus, options_category
from base.catalog_groups import every_row

from .conftest import HUB_DB, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def _doubled(amount: int, category: str | None) -> int:
    return 2 * amount if category else amount


def test_each_set_menu_and_its_supplements_are_priced_at_its_own_category(menu_of_the_day):
    menu = offered_menus(menu_reader(visitor()), _doubled)[0]
    hake = next(choice for course in menu["courses"] for choice in course["choices"] if choice["name"] == "Hake")
    assert (menu["price"], menu["tax_category_key"], hake["price_delta"]) == (2700, FOOD, 400)


def test_a_dish_s_options_go_at_its_own_category_or_at_the_set_menu_s_that_offers_it(dishes, menu_of_the_day):
    reader = menu_reader(visitor())
    shown = every_row(reader, "inventory.product.list_for_sale", show_on_website=True)
    _combo, lentils, _hake = menu_of_the_day
    assert options_category(reader, shown, dishes["croquettes"].id, _doubled) == FOOD
    assert options_category(reader, shown, lentils.product_id, _doubled) == FOOD
    with pytest.raises(NotFound):
        options_category(reader, shown, dishes["staff_meal"].id, _doubled)
