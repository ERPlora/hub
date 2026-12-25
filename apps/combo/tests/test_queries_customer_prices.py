"""The menus at the prices a customer pays (``combo.combo.for_customer``): while the business's prices do not carry the
VAT, a menu comes with the VAT the till adds to it with the first choices on offer."""

import pytest
from live.context import system_context

from base.operations import call

from .conftest import (
    ALCOHOL,
    ALCOHOL_TO_GO,
    DRINK,
    FOOD,
    HUB_DB,
    A,
    make_combo,
    make_group,
    make_option,
    make_product,
    menu_of_the_day,
    pick,
    run,
    sandwich_and_beer,
)

pytestmark = HUB_DB


@pytest.fixture
def without_vat():
    call(system_context(A), "sale.settings.update", {"default_tax_included": False})


def offered() -> dict:
    return {menu.name: menu for menu in run("combo.combo.for_customer", {}).rows}


def choices(menu) -> dict:
    return {option.product_name: option for group in menu.groups for option in group.options}


def till_total(combo, *options) -> int:
    """What Sales charges for one of ``combo`` with ``options`` picked."""
    lines = [{"combo_id": str(combo.id), "choices": pick(*options)}]
    return call(system_context(A), "sale.checkout.preview", {"combo_lines": lines}).total


def first_choices(combo) -> list:
    return [group.options.order_by("sort_order").first() for group in combo.groups.order_by("sort_order")]


@pytest.mark.parametrize(("supply_kind", "expected"), [("goods", 681), ("service", 660)])
def test_a_menu_is_announced_at_what_the_till_charges_for_its_first_choices(without_vat, supply_kind, expected):
    combo = sandwich_and_beer(supply_kind)
    assert (offered()["Sandwich pack"].price, till_total(combo, *first_choices(combo))) == (expected, expected)


def test_a_menu_split_among_categories_at_one_rate_is_announced_to_the_cent_as_the_till_charges_it(without_vat):
    combo = make_combo("Coffee pack", price=30, supply_kind="goods")
    make_option(make_group(combo, "Bite"), make_product("Biscuit", price=100))
    make_option(make_group(combo, "Drink"), make_product("Coffee", price=100, tax=DRINK))
    # 0,30 € at 10 % once; 0,15 € and 0,15 € on their own would round to 0,34 €.
    assert (offered()["Coffee pack"].price, till_total(combo, *first_choices(combo))) == (33, 33)


def test_with_vat_in_the_prices_every_menu_is_announced_at_its_closed_price():
    sandwich_and_beer()
    menu_of_the_day()
    menus = offered()
    assert (menus["Sandwich pack"].price, menus["Menu of the day"].price) == (600, 1350)
    assert choices(menus["Menu of the day"])["Hake"].price_delta == 200


def test_a_supplement_of_a_split_menu_carries_the_vat_of_the_price_it_adds_to(without_vat):
    combo = sandwich_and_beer()
    make_option(combo.groups.get(name="Sandwich"), make_product("Sirloin sandwich", price=450), price_delta=200)
    # 2,00 € shared as the menu's price is: 1,38 € at 10 % and 0,62 € at 21 %.
    assert choices(offered()["Sandwich pack"])["Sirloin sandwich"].price_delta == 227


def test_a_dish_s_options_go_at_the_rate_its_menu_is_billed_at(without_vat):
    sandwich_and_beer()
    menu_of_the_day()
    menus = offered()
    split = {name: option.tax_category_key for name, option in choices(menus["Sandwich pack"]).items()}
    assert split == {"Ham sandwich": FOOD, "Beer": ALCOHOL_TO_GO}
    assert {option.tax_category_key for option in choices(menus["Menu of the day"]).values()} == {FOOD}


def test_the_choices_announced_are_as_many_as_each_course_asks_and_none_of_an_optional_one(without_vat):
    combo = make_combo("Two drinks pack", price=1000, supply_kind="goods")
    drinks = make_group(combo, "Drinks", min_choices=2, max_choices=2)
    make_option(drinks, make_product("Water", price=100, tax=DRINK))
    make_option(drinks, make_product("Beer", price=100, tax=ALCOHOL))
    make_option(make_group(combo, "Extra", min_choices=0), make_product("Wine", price=800, tax=ALCOHOL))
    assert offered()["Two drinks pack"].price == 550 + 605
    drinks.allow_repeat = True
    drinks.save(update_fields=["allow_repeat"])
    assert offered()["Two drinks pack"].price == 1100


def test_a_menu_with_nothing_compulsory_is_announced_with_its_first_choice(without_vat):
    combo = make_combo("Snack", price=1000, supply_kind="goods")
    course = make_group(combo, "Pick", min_choices=0)
    make_option(course, make_product("Beer", price=100, tax=ALCOHOL))
    make_option(course, make_product("Water", price=100, tax=DRINK))
    assert offered()["Snack"].price == 1210
    course.allow_repeat = True
    course.save(update_fields=["allow_repeat"])
    side = make_group(combo, "Side", min_choices=0, allow_repeat=True)
    make_option(side, make_product("Olives", price=100))
    assert offered()["Snack"].price == 1210


def test_a_sold_out_first_choice_gives_way_to_the_next_one(without_vat):
    combo = sandwich_and_beer()
    beer = combo.groups.get(name="Drink").options.get()
    make_option(beer.group, make_product("Water", price=100, tax=DRINK))
    beer.is_available = False
    beer.save(update_fields=["is_available"])
    assert offered()["Sandwich pack"].price == 660


def test_a_menu_whose_first_choices_cannot_be_split_is_announced_as_it_is(without_vat):
    # Both are free in the catalogue and billed at different rates: the till refuses that pick, so no VAT is guessed.
    combo = sandwich_and_beer()
    for option in first_choices(combo):
        option.product.price = 0
        option.product.save(update_fields=["price"])
    make_option(combo.groups.get(name="Drink"), make_product("Water", price=100, tax=DRINK))
    assert offered()["Sandwich pack"].price == 600
