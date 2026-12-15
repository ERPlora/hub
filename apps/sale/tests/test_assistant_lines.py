"""The assistant's card of a write that sends several lines of a check (opening one, charging loose lines, adding a menu)
says each line as the check on the till paints it: its product, menu or service by its name, its modifiers, the dishes
of its menu (``2× Coffee (Oat milk)``), that it is on the house and why, its note, who serves it, its quantity and its
price; never «Lines: 2 items». A record the person cannot read leaves the lines counted, never named by a guess."""

import uuid

import pytest
from live.context import system_context
from live.operations import get

from apps.sale.tests.conftest import HUB_DB, A, ctx_for, run
from base import assistant

pytestmark = HUB_DB


def setup(name: str, data: dict):
    return run(name, data, system_context(A))


def field(write: str, arguments: dict, name: str, language: str = "en") -> dict:
    fields = assistant.cards.card(get(write), arguments, language, ctx_for(language=language))["fields"]
    (said,) = [each for each in fields if each["name"] == name]
    return said


def said(write: str, arguments: dict, name: str, language: str = "en") -> list[str] | None:
    """The words of each item of the list ``name``, or ``None`` when the card counts them."""
    shown = field(write, arguments, name, language)
    return shown["value"] if shown.get("named") is True else None


@pytest.fixture
def burger(product):
    burger = product("Burger", "BUR", 1200, "restaurant.food")
    setup("modifier.group.create", {"name": "Extras", "max_choices": 4})
    cheese = setup("modifier.option.create", {"group": "Extras", "name": "Cheese", "price_delta": 100})
    bacon = setup("modifier.option.create", {"group": "Extras", "name": "Bacon", "price_delta": 150})
    return {"id": str(burger.id), "options": [str(cheese.id), str(bacon.id)]}


@pytest.fixture
def menu(product):
    """«Menu of the day»: lentils to start, and a coffee with or without oat milk to end."""
    product("Lentils", "LEN", 500, "restaurant.food", initial_stock="10")
    product("Coffee", "COF", 150, "restaurant.drink")
    setup("combo.combo.create", {"name": "Menu of the day", "price": 1350, "tax_category_key": "restaurant.food"})
    setup("combo.group.create", {"combo": "Menu of the day", "name": "Starters"})
    setup("combo.group.create", {"combo": "Menu of the day", "name": "Desserts"})
    lentils = setup("combo.option.create", {"combo": "Menu of the day", "group": "Starters", "product": "LEN"})
    coffee = setup("combo.option.create", {"combo": "Menu of the day", "group": "Desserts", "product": "COF"})
    setup("modifier.group.create", {"name": "Milk", "max_choices": 1})
    oat = setup("modifier.option.create", {"group": "Milk", "name": "Oat milk", "price_delta": 0})
    combo = run("combo.combo.for_sale", {}, system_context(A)).rows[0]
    return {"id": str(combo.id), "lentils": str(lentils.id), "coffee": str(coffee.id), "oat": str(oat.id)}


# ── A line of a product: its modifiers, and on the house ─────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("language", "gift"), [("en", "Comp"), ("es", "Invitación")])
def test_a_line_says_its_modifiers_and_that_it_is_on_the_house_and_why(burger, language, gift):
    """The yes of «on the house» changes what the line charges: the card says it, and why, beside the product."""
    lines = [
        {"product_id": burger["id"], "quantity": "2", "option_ids": burger["options"]},
        {"product_id": burger["id"], "is_gift": True, "gift_reason": "Birthday", "notes": "No onion"},
    ]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines", language) == [
        "Burger (Cheese, Bacon) · 2",
        f"Burger · {gift}: Birthday · No onion",
    ]


def test_a_line_on_the_house_without_a_reason_says_so(burger):
    lines = [{"product_id": burger["id"], "is_gift": True}]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines") == ["Burger · Comp"]


def test_a_line_says_who_serves_it(burger):
    bea = setup("staff.member.create", {"first_name": "Bea", "last_name": "Ruiz"})
    lines = [{"product_id": burger["id"], "staff_id": str(bea.id)}]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines") == ["Burger · Bea Ruiz"]


def test_a_product_said_in_words_is_the_one_the_write_finds(burger):
    lines = [{"product": "burg", "option_ids": burger["options"][:1]}]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines") == ["Burger (Cheese)"]


def test_a_charge_of_loose_lines_says_each_line(burger):
    lines = [{"product_id": burger["id"], "option_ids": burger["options"], "is_gift": True}]
    for write in ("sale.sale.complete", "sale.sale.complete_over_limit"):
        assert said(write, {"lines": lines, "idempotency_key": "card-lines-0001"}, "lines") == [
            "Burger (Cheese, Bacon) · Comp"
        ], write


# ── A menu: its dishes, as the check paints them ─────────────────────────────────────────────────────────────────────


def test_a_menu_line_says_its_dishes_as_the_check_paints_them(menu):
    lines = [
        {
            "combo_id": menu["id"],
            "choices": [{"option_id": menu["lentils"]}, {"option_id": menu["coffee"], "quantity": 2, "option_ids": [menu["oat"]]}],
        }
    ]
    assert said("sale.order.open", {"label": "Bar 2", "combo_lines": lines}, "combo_lines") == [
        "Menu of the day · Lentils, 2× Coffee (Oat milk)"
    ]


def test_a_dish_given_by_its_choice_and_by_words_is_the_one_of_its_choice(menu):
    """The charge takes the dish by its choice and leaves the words aside: the card says that one."""
    lines = [{"combo_id": menu["id"], "choices": [{"option_id": menu["lentils"], "product": "Coffee"}]}]
    assert said("sale.order.open", {"label": "Bar 2", "combo_lines": lines}, "combo_lines") == ["Menu of the day · Lentils"]


def test_adding_a_menu_says_each_dish_with_its_modifiers_and_its_course(menu):
    order = run("sale.order.open", {"label": "Bar 2"})
    choices = [{"option_id": menu["lentils"]}, {"product": "Coffee", "group": "Desserts", "option_ids": [menu["oat"]]}]
    arguments = {"order_id": str(order.id), "combo_id": menu["id"], "choices": choices}
    assert said("sale.order.add_combo_line", arguments, "choices") == ["Lentils", "Coffee (Oat milk) · Desserts"]


# ── An open price and a service: their price ─────────────────────────────────────────────────────────────────────


@pytest.mark.parametrize(("language", "words"), [("en", "Fruit · 0.5 · €3.50"), ("es", "Fruit · 0,5 · 3,50\xa0€")])
def test_an_open_price_line_says_its_section_its_quantity_and_its_price(language, words):
    fruit = run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    lines = [{"department_id": str(fruit.id), "quantity": "0.5", "unit_price": 350}]
    assert said("sale.order.open", {"label": "Bar 2", "open_lines": lines}, "open_lines", language) == [words]


def test_an_open_price_line_with_a_name_says_its_name():
    run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    lines = [{"department": "Fruit", "name": "Watermelon", "unit_price": 350}]
    assert said("sale.order.open", {"label": "Bar 2", "open_lines": lines}, "open_lines") == ["Watermelon · €3.50"]


def test_an_open_price_line_of_a_section_said_in_words_says_those_words():
    run("sale.department.create", {"name": "Fruit", "tax_category_key": "product.generic"})
    lines = [{"department": "Fruit", "unit_price": 350}]
    assert said("sale.order.open", {"label": "Bar 2", "open_lines": lines}, "open_lines") == ["Fruit · €3.50"]


def test_an_open_price_line_without_a_section_says_its_tax_category_by_its_name():
    lines = [{"tax_category_key": "product.generic", "unit_price": 350}]
    assert said("sale.order.open", {"label": "Bar 2", "open_lines": lines}, "open_lines") == [
        "Product — generic · €3.50"
    ]


def test_a_service_said_in_words_says_those_words_and_the_price_typed_for_it():
    lines = [{"service": "Haircut", "unit_price": 1800}]
    assert said("sale.order.open", {"label": "Bar 2", "service_lines": lines}, "service_lines") == ["Haircut · €18.00"]


def test_a_menu_said_in_words_with_no_dish_picked_says_those_words_alone():
    lines = [{"combo": "Menu of the day"}]
    assert said("sale.order.open", {"label": "Bar 2", "combo_lines": lines}, "combo_lines") == ["Menu of the day"]


def test_a_service_line_says_the_price_it_was_booked_at():
    haircut = setup("service.service.create", {"name": "Haircut", "price": 2500, "tax_category_key": "service.generic"})
    lines = [{"service_id": str(haircut.id), "booked_price": 2000}]
    assert said("sale.order.open", {"label": "Bar 2", "service_lines": lines}, "service_lines") == ["Haircut · €20.00"]


# ── Never named by a guess ───────────────────────────────────────────────────────────────────────────────────────


def test_a_product_that_is_not_there_leaves_the_lines_counted(burger):
    lines = [{"product_id": burger["id"]}, {"product_id": str(uuid.uuid4()), "is_gift": True}]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines") is None


def test_a_dish_that_is_not_there_names_no_dish_of_a_menu_added(menu):
    """The card is drawn, and says the dishes as it says any list it cannot name: never a dish by a guess."""
    order = run("sale.order.open", {"label": "Bar 2"})
    choices = [{"option_id": str(uuid.uuid4())}, {"product": "cof"}]
    arguments = {"order_id": str(order.id), "combo_id": menu["id"], "choices": choices}
    shown = str(field("sale.order.add_combo_line", arguments, "choices")["value"])
    assert "Lentils" not in shown and "Coffee" not in shown


def test_a_modifier_that_is_not_there_leaves_the_lines_counted(burger):
    lines = [{"product_id": burger["id"], "option_ids": [str(uuid.uuid4())]}]
    assert said("sale.order.open", {"label": "Bar 2", "lines": lines}, "lines") is None
