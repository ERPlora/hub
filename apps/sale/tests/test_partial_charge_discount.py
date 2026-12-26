"""A check charged in parts with a fixed amount off its whole (SALE-F22): the amount is shared between the charges in
proportion to what each one takes, the part charged taking its share rounded up to the cent, so each part pays its share,
the parts add up to the check's total and what is left can always be charged."""

from apps.sale.tests.check_discounts import charge_lines, discount, ref, till_total
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def open_check():
    return run("sale.order.open", {"lines": [{"product": "BEE"}, {"product": "WAT"}]})


def the_beer(order):
    return next(line for line in order.lines if line.name == "Beer")


def marked_total(order, lines) -> int:
    return run("sale.checkout.preview", {**ref(order), "line_ids": [str(line.id) for line in lines]}).total


def charge(order, lines=(), key: str = "part"):
    return charge_lines(order, lines, key=key)


def test_the_part_charged_first_pays_its_share_of_a_fixed_amount(beer_and_water, without_kitchen):
    order = open_check()
    discount(order, amount=300)
    # 3,00 € off 2,20 € and 2,00 €: 1,58 € of it comes off the beer (1,571… rounded up).
    assert marked_total(order, [the_beer(order)]) == 62
    assert charge(order, [the_beer(order)]).total == 62


def test_what_is_left_after_a_part_is_charged_with_the_rest_of_the_amount(beer_and_water, without_kitchen):
    order = open_check()
    discount(order, amount=300)
    first = charge(order, [the_beer(order)])
    assert till_total(order) == 58
    rest = charge(order, key="rest")
    assert first.total + rest.total == 420 - 300


def test_a_fixed_amount_bigger_than_the_last_line_still_lets_it_be_charged(product, without_kitchen):
    product("Mugs", "MUG", 2420, "restaurant.drink")
    product("Coffee", "COF", 1000, "restaurant.drink")
    order = run("sale.order.open", {"lines": [{"product": "MUG"}, {"product": "COF"}]})
    discount(order, amount=2000)
    mugs = next(line for line in order.lines if line.name == "Mugs")
    first = charge(order, [mugs])
    rest = charge(order, key="rest")
    # 14,20 € in all: 10,04 € and 4,16 €, never more than the whole check.
    assert (first.total, rest.total) == (1004, 416)


def test_the_check_keeps_what_is_left_of_the_amount_for_its_last_charge(beer_and_water, without_kitchen):
    order = open_check()
    discount(order, amount=300)
    charge(order, [the_beer(order)])
    assert run("sale.order.get", ref(order)).discount_amount == 142
