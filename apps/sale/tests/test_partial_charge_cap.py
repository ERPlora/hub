"""The business's maximum discount on a check charged in parts or split (SALE-F22, SALE-F23) with a fixed amount off
right at it: the maximum is judged on the whole check the amount was written on, and the cent the sharing rounds never
refuses a part to someone who may not approve a discount above it. A part over the maximum is still refused."""

import pytest
from live.errors import Conflict

from apps.sale.tests.check_discounts import charge_lines, discount, ref
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


@pytest.fixture
def at_ten_percent(db):
    run("sale.settings.update", {"max_discount_percent": 10})


def open_check(product, *prices: int):
    for index, price in enumerate(prices):
        product(f"Drink {index}", f"DR{index}", price, "restaurant.drink")
    return run("sale.order.open", {"lines": [{"product": f"DR{index}"} for index in range(len(prices))]})


def employee_charges(order, lines=(), key: str = "rest") -> int:
    return charge_lines(order, lines, key=key, ctx=ctx_for("hub_employee")).total


def test_the_first_part_is_charged_though_its_share_rounds_a_cent_over(product, at_ten_percent, without_kitchen):
    # 0,40 € off 1,55 € and 2,45 €, the 10 % of the whole check: the first one's share, 0,155 €, is 0,16 € to the cent.
    order = open_check(product, 155, 245)
    discount(order, amount=40)
    first = order.lines[0]
    assert employee_charges(order, [first], key="first") == 139
    assert employee_charges(order) == 221


def test_the_part_that_closes_the_check_is_charged_with_what_the_others_left(product, at_ten_percent, without_kitchen):
    # 0,40 € off 1,54 € and 2,46 €: the first one takes the rounded cent, so what is left stays within the 10 % of 2,46 €.
    order = open_check(product, 154, 246)
    discount(order, amount=40)
    first = employee_charges(order, [order.lines[0]], key="first")
    assert first + employee_charges(order) == 400 - 40


def test_a_check_charged_line_by_line_is_charged_to_its_last_line(product, at_ten_percent, without_kitchen):
    order = open_check(product, 102, 104, 114)
    discount(order, amount=32)
    first, second, _third = order.lines
    totals = [employee_charges(order, [first], key="1"), employee_charges(order, [second], key="2"), employee_charges(order)]
    assert totals == [91, 93, 104]
    assert sum(totals) == 320 - 32


def test_each_half_of_a_split_check_is_charged_at_the_maximum(product, at_ten_percent, without_kitchen):
    order = open_check(product, 155, 245)
    discount(order, amount=40)
    split = run("sale.order.split", {**ref(order), "line_ids": [str(order.lines[0].id)]})
    assert (split.order.discount_amount, split.new_order.discount_amount) == (25, 15)
    assert (employee_charges(split.order), employee_charges(split.new_order)) == (220, 140)


def test_a_part_of_a_check_whose_amount_off_went_over_the_maximum_is_still_refused(product, at_ten_percent, without_kitchen):
    # 0,50 € off 5,00 €; once the 2,45 € line goes, it is a fifth of what is left.
    order = open_check(product, 155, 245, 100)
    discount(order, amount=50)
    run("sale.order.remove_line", {**ref(order), "line_id": str(order.lines[1].id)})
    with pytest.raises(Conflict) as refused:
        employee_charges(order, [order.lines[0]], key="first")
    assert refused.value.code == "sale.discount_over_limit"
