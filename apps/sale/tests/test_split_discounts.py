"""Splitting a check changes nothing that is owed (SALE-F23, TABLE-F17): the two checks add up to the original to the
cent. The new check is born with the same ticket percent, its lines move as they were, a fixed amount is shared in
proportion to what each check keeps, and what a manager approved is not asked again at the charge (SALE-F14)."""

from apps.sale.tests.check_discounts import charge_as_an_employee, discount, ref, till_total
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


def open_check():
    return run("sale.order.open", {"lines": [{"product": "WAT"}, {"product": "BEE"}]})


def the_beer(order):
    return next(line for line in order.lines if line.name == "Beer")


def split_the_beer(order):
    return run("sale.order.split", {**ref(order), "line_ids": [str(the_beer(order).id)]})


def test_the_new_check_is_born_with_the_same_ticket_percent(beer_and_water):
    order = open_check()
    discount(order, "10")
    split = split_the_beer(order)
    assert (till_total(split.order), till_total(split.new_order)) == (180, 198)
    assert (split.order.discount_percent, split.new_order.discount_percent) == (10, 10)
    [beer] = split.new_order.lines
    assert (beer.discount_percent, beer.line_total) == (0, 220)


def test_joining_the_two_halves_again_leaves_the_check_as_it_was(beer_and_water):
    order = open_check()
    discount(order, "10")
    split = split_the_beer(order)
    joined = run("sale.order.merge", {"from_order_id": str(split.new_order.id), "to_order_id": str(order.id)})
    assert (joined.discount_percent, till_total(joined)) == (10, 378)
    assert [line.discount_percent for line in joined.lines] == [0, 0]


def test_a_fixed_amount_is_shared_in_proportion_to_what_each_check_keeps(beer_and_water):
    order = open_check()
    discount(order, amount=42)
    split = split_the_beer(order)
    assert (split.order.discount_amount, split.new_order.discount_amount) == (20, 22)
    assert (till_total(split.order), till_total(split.new_order)) == (180, 198)


def test_a_blank_split_gives_the_new_check_the_percent_and_none_of_the_amount(beer_and_water):
    order = open_check()
    discount(order, "10", amount=42)
    split = run("sale.order.split", ref(order))
    assert (split.order.discount_percent, split.order.discount_amount) == (10, 42)
    assert (split.new_order.discount_percent, split.new_order.discount_amount) == (10, 0)


def test_a_percent_a_manager_approved_is_not_asked_again_after_splitting(beer_and_water):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = open_check()
    discount(order, "50", operation="sale.order.set_discount_over_limit")
    assert charge_as_an_employee(split_the_beer(order).new_order).total == 110


def test_a_line_discount_and_the_ticket_percent_split_away_need_no_new_approval(beer_and_water):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = open_check()
    run("sale.order.set_line_discount", {**ref(order), "line_id": str(the_beer(order).id), "discount_percent": "10"})
    discount(order, "10")
    # Each discount stays within the maximum, as before splitting: 2,20 € less 10 % and 10 % again is 1,78 €.
    assert charge_as_an_employee(split_the_beer(order).new_order).total == 178


def test_an_amount_a_manager_approved_is_not_asked_again_after_splitting(beer_and_water):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = open_check()
    discount(order, amount=300, operation="sale.order.set_discount_over_limit")
    split = split_the_beer(order)
    # 3,00 € shared as 2,00 € and 2,20 €: 1,43 € and 1,57 €.
    assert (split.order.discount_amount, split.new_order.discount_amount) == (143, 157)
    assert charge_as_an_employee(split.new_order).total == 220 - 157
