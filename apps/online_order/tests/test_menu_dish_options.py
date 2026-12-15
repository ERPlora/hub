"""The options of Modifiers of a dish picked in a set menu, ordered from the table's page.

A dish of a set menu asks the groups of Modifiers it asks on the till's menu sheet, also a dish the business does not
show on its own: the page reads them, the customer picks them, and the send has Modifiers check and value them for each
dish and Menus price the menu with them, as Sales does when a waiter adds the menu. What the till would refuse on
accepting it (a required group left empty) is refused on sending, and nothing is saved.
"""

import pytest
from live.errors import Conflict, NotFound

from apps.modifier.tests.conftest import group as modifier_group
from apps.modifier.tests.conftest import link as modifier_link
from apps.modifier.tests.conftest import option as modifier_option
from apps.online_order.models import Order, TableCode
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession

from .conftest import HUB_DB, employee, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.fixture
def doneness(menu_of_the_day):
    """The hake of «Menu of the day» asks «Doneness» (one, required) and takes «Extras» (cheese +1,00 €)."""
    combo, lentils, hake = menu_of_the_day
    modifier_group("Doneness", min_choices=1, max_choices=1)
    modifier_group("Extras", min_choices=0, max_choices=2)
    rare = modifier_option("Doneness", "Rare")
    cheese = modifier_option("Extras", "Cheese", price_delta=100)
    for group in ("Doneness", "Extras"):
        modifier_link(group, product_id=str(hake.product_id))
    return {"rare": rare, "cheese": cheese}


def set_menu(menu_of_the_day, *hake_options) -> dict:
    combo, lentils, hake = menu_of_the_day
    picked_hake = {"option_id": str(hake.id)}
    if hake_options:
        picked_hake["option_ids"] = [str(option.id) for option in hake_options]
    return {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id)}, picked_hake]}


def test_a_dish_of_the_menu_left_without_its_required_option_writes_nothing(table_code, menu_of_the_day, doneness):
    with pytest.raises(Conflict) as refused:
        send(table_code, set_menu(menu_of_the_day))
    assert (refused.value.code, refused.value.message) == ("modifier.choice_below_min", "Choose at least 1 in “Doneness”.")
    assert Order.objects.count() == 0


def test_a_dish_s_options_are_valued_by_modifiers_and_priced_with_the_menu(table_code, menu_of_the_day, doneness):
    combo, lentils, hake = menu_of_the_day
    sent = send(table_code, set_menu(menu_of_the_day, doneness["rare"], doneness["cheese"]))
    assert sent.total == 1350 + 200 + 100
    line = Order.objects.get().lines.get()
    assert line.unit_price == 1650
    assert line.picks[1] == {
        "option_id": str(hake.id),
        "name": "Hake",
        "course": "Mains",
        "quantity": 1,
        "price_delta": 200,
        "options": [
            {"option_id": str(doneness["rare"].id), "name": "Rare", "price_delta": 0},
            {"option_id": str(doneness["cheese"].id), "name": "Cheese", "price_delta": 100},
        ],
    }
    assert "options" not in line.picks[0]


def test_the_order_names_each_dish_with_its_options(table_code, menu_of_the_day, doneness):
    send(table_code, set_menu(menu_of_the_day, doneness["rare"]))
    [waiting] = run("online_order.order.list", {}, employee()).rows
    assert waiting.lines[0].picks == ["Lentils", "Hake (Rare)"]


def test_accepting_it_puts_the_menu_in_the_check_with_each_dish_s_options(table_code, menu_of_the_day, doneness):
    sent = send(table_code, set_menu(menu_of_the_day, doneness["rare"], doneness["cheese"]))
    run("online_order.order.accept", {"id": str(sent.id)}, employee())
    table_id = TableCode.objects.get(code=table_code).table_id
    check = Check.objects.get(pk=TableSession.objects.get(table_id=table_id, status="open").order_id)
    [line] = check.lines.all()
    assert (line.name, line.unit_price) == ("Menu of the day", 1650)
    hake = line.combo["components"][1]
    assert (hake["product_name"], [option["name"] for option in hake["options"]]) == ("Hake", ["Rare", "Cheese"])
    assert Order.objects.get().status == "accepted"


def options(code: str, product_id) -> list:
    return run("online_order.public.options", {"code": code, "product_id": str(product_id)}, visitor()).groups


def test_the_page_reads_the_options_of_a_dish_only_a_set_menu_offers(table_code, menu_of_the_day, doneness):
    combo, lentils, hake = menu_of_the_day
    assert [group.name for group in options(table_code, hake.product_id)] == ["Doneness", "Extras"]
    assert options(table_code, lentils.product_id) == []


def test_a_dish_of_a_menu_no_longer_on_sale_has_no_options_to_read(table_code, menu_of_the_day, doneness):
    combo, lentils, hake = menu_of_the_day
    combo.is_active = False
    combo.save()
    with pytest.raises(NotFound) as refused:
        options(table_code, hake.product_id)
    assert refused.value.code == "online_order.not_on_menu"


def test_each_dish_of_a_set_menu_says_its_product(table_code, menu_of_the_day):
    combo, lentils, hake = menu_of_the_day
    [read] = run("online_order.public.menu", {"code": table_code}, visitor()).combos
    picked = {choice.id: choice.product_id for course in read.courses for choice in course.choices}
    assert (picked[lentils.id], picked[hake.id]) == (lentils.product_id, hake.product_id)
