"""What a customer sees on the order page is what the till charges (ONLINE_ORDER-F09, F11, F14): in a business whose
prices do not carry VAT (Sales › Settings, «Prices include VAT» off) each price on the menu comes with its VAT, and an
order's total is the till's, to the cent. With prices that carry it, as every business starts, nothing changes."""

import pytest

from apps.combo.tests.conftest import GENERIC, make_product, pick, sandwich_and_beer
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check

from .conftest import HUB_DB, ctx_for, deliver, dish, employee, run, visitor, week
from .test_pickup_accept import accept, order_ahead

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.fixture
def without_vat():
    """Business A sells with prices that do not carry VAT, as its owner sets it in Sales."""
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))


@pytest.fixture
def paper():
    """A box of paper at 24,50 € and a pen at 12,50 €, at the general VAT (21 %), on the menu."""
    return {
        "folios": make_product("Paper box", price=2450, sku="FOL", tax=GENERIC),
        "pen": make_product("Pen", price=1250, sku="PEN", tax=GENERIC),
    }


@pytest.fixture
def open_for_pickup(noon, pickup_on):
    week()


def menu_prices() -> dict[str, int]:
    menu = run("online_order.public.menu", {}, visitor())
    return {item.name: item.price for group in menu.groups for item in group.items}


def till_total(check: Check) -> int:
    return run("sale.checkout.preview", {"order_id": str(check.id)}, employee()).total


def test_the_menu_shows_each_price_with_its_vat(without_vat, pickup_on, paper, dishes):
    prices = menu_prices()
    # 24,50 € + 21 % = 29,645 → 29,65 €; croquettes 7,50 € + 10 % = 8,25 €.
    assert (prices["Paper box"], prices["Pen"], prices["Croquettes"]) == (2965, 1513, 825)


def test_prices_that_carry_vat_are_shown_as_they_are(pickup_on, paper, dishes):
    prices = menu_prices()
    assert (prices["Paper box"], prices["Croquettes"]) == (2450, 750)


def test_an_order_ahead_comes_to_what_the_till_charges_and_says_so_until_it_is_paid(without_vat, open_for_pickup, paper):
    # Two pens: 25,00 € + 5,25 € of VAT. Twice the pen's 15,13 € would be a cent more.
    sent = order_ahead(dish(paper["pen"], 2), dish(paper["folios"]))
    assert sent.total == 2500 + 525 + 2965
    accept(sent.id)
    shown = run("online_order.public.orders", {"ids": [str(sent.id)]}, visitor()).orders[0].total
    listed = run("online_order.order.get", {"id": str(sent.id)}, employee()).total
    assert (shown, listed, Order.objects.get().total) == (sent.total, sent.total, sent.total)
    assert till_total(Check.objects.get()) == sent.total


def test_with_prices_that_carry_vat_the_order_comes_to_its_dishes(open_for_pickup, paper):
    sent = order_ahead(dish(paper["pen"], 2), dish(paper["folios"]))
    assert sent.total == 2 * 1250 + 2450
    accept(sent.id)
    assert till_total(Check.objects.get()) == sent.total


def test_a_dish_s_options_and_a_set_menu_with_its_supplements_show_their_vat(without_vat, pickup_on, aioli, menu_of_the_day, dishes):
    options = run("online_order.public.options", {"product_id": str(dishes["croquettes"].id)}, visitor())
    menu = run("online_order.public.menu", {}, visitor()).combos[0]
    supplements = {choice.name: choice.price_delta for course in menu.courses for choice in course.choices}
    # Aioli 0,50 € and the menu 13,50 € (hake +2,00 €), all of food at 10 %.
    assert (options.groups[0].options[0].price_delta, menu.price, supplements["Hake"]) == (55, 1485, 220)


def test_a_delivery_shows_its_charge_with_vat_and_comes_to_what_the_till_charges(without_vat, noon, delivery_on, paper, centre):
    week()
    zone = run("online_order.public.menu", {}, visitor()).delivery_zones[0]
    # The charge of 2,50 € is delivering food, at 10 %; the minimum is what the dishes must come to as shown.
    assert (zone.delivery_fee, zone.min_order) == (275, 1000)
    sent = deliver(dish(paper["pen"]))
    assert sent.total == 1513 + 275
    accept(sent.id)
    assert till_total(Check.objects.get()) == sent.total


def test_the_minimum_of_a_delivery_is_reached_by_the_dishes_as_the_customer_sees_them(without_vat, noon, delivery_on, centre):
    week()
    # 9,00 € + 21 % = 10,89 €: over the 10,00 € the zone asks, as the page says.
    notebook = make_product("Notebook", price=900, sku="NOTE", tax=GENERIC)
    assert deliver(dish(notebook)).total == 1089 + 275


def test_a_set_menu_ordered_before_a_dish_keeps_its_own_share_of_what_the_till_charges(without_vat, open_for_pickup, paper, menu_of_the_day):
    combo, lentils, hake = menu_of_the_day
    menu = {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id)}, {"option_id": str(hake.id)}]}
    lines = [menu, dish(paper["pen"], 2)]
    asked = run("online_order.public.quote", {"lines": lines}, visitor())
    # The menu with hake, 15,50 € at 10 %, then two pens, 25,00 € at 21 %: each line says its own share, in the order sent.
    assert (asked.lines, asked.total) == ([1705, 3025], 1705 + 3025)
    sent = order_ahead(*lines)
    accept(sent.id)
    assert (sent.total, till_total(Check.objects.get())) == (asked.total, asked.total)


def test_the_page_is_told_to_ask_for_the_total_only_while_the_prices_do_not_carry_vat(pickup_on, paper):
    assert run("online_order.public.menu", {}, visitor()).quoted_total is False
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))
    assert run("online_order.public.menu", {}, visitor()).quoted_total is True


@pytest.mark.parametrize(("supply_kind", "expected"), [("goods", 681), ("service", 660)])
def test_a_set_menu_is_announced_at_what_the_till_charges(without_vat, open_for_pickup, supply_kind, expected):
    combo = sandwich_and_beer(supply_kind)
    announced = run("online_order.public.menu", {}, visitor()).combos[0].price
    options = [group.options.get() for group in combo.groups.order_by("sort_order")]
    sent = order_ahead({"combo_id": str(combo.id), "choices": pick(*options)})
    accept(sent.id)
    # 6,00 € split, 4,15 € of sandwich at 10 % and 1,85 € of beer at 21 %; eaten in, all of it at 10 %.
    assert (announced, sent.total, till_total(Check.objects.get())) == (expected, expected, expected)


def test_a_set_menu_at_a_table_is_announced_as_the_page_to_order_ahead_does(without_vat, table_code):
    sandwich_and_beer()
    assert run("online_order.public.menu", {"code": table_code}, visitor()).combos[0].price == 681
