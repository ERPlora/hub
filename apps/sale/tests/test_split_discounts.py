"""Splitting a check changes nothing that is owed (SALE-F23, TABLE-F17): the two checks add up to the original to the
cent. A ticket percent goes with the lines that move, a fixed amount is shared in proportion to what each check keeps,
and what a manager approved is not asked again at the charge (SALE-F14)."""

import pytest

from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


@pytest.fixture
def bar(product):
    product("Beer", "BEE", 220, "restaurant.drink")
    product("Water", "WAT", 200, "restaurant.drink")


def open_check():
    return run("sale.order.open", {"lines": [{"product": "WAT"}, {"product": "BEE"}]})


def ref(order) -> dict:
    return {"order_id": str(order.id)}


def discount(order, percent: str = "0", amount: int = 0, *, operation: str = "sale.order.set_discount"):
    run(operation, {**ref(order), "discount_percent": percent, "discount_amount": amount})


def split_the_beer(order):
    beer = next(line for line in order.lines if line.name == "Beer")
    return run("sale.order.split", {**ref(order), "line_ids": [str(beer.id)]})


def till_total(order) -> int:
    return run("sale.checkout.preview", ref(order)).total


def test_a_ticket_percent_goes_with_the_lines_that_move(bar):
    order = open_check()
    discount(order, "10")
    split = split_the_beer(order)
    assert (till_total(split.order), till_total(split.new_order)) == (180, 198)
    [beer] = split.new_order.lines
    assert (beer.discount_percent, beer.line_total, split.new_order.discount_percent) == (10, 198, 0)
    assert split.order.discount_percent == 10


def test_a_fixed_amount_is_shared_in_proportion_to_what_each_check_keeps(bar):
    order = open_check()
    discount(order, amount=42)
    split = split_the_beer(order)
    assert (split.order.discount_amount, split.new_order.discount_amount) == (20, 22)
    assert (till_total(split.order), till_total(split.new_order)) == (180, 198)


def test_a_blank_split_leaves_the_whole_discount_where_it_was(bar):
    order = open_check()
    discount(order, "10", amount=42)
    split = run("sale.order.split", ref(order))
    assert (split.order.discount_percent, split.order.discount_amount) == (10, 42)
    assert (split.new_order.discount_percent, split.new_order.discount_amount) == (0, 0)


def charge_as_an_employee(order):
    return run(
        "sale.sale.complete",
        {"idempotency_key": "pos-split-0001", "order_id": str(order.id), "payments": [{"method": "card"}]},
        ctx_for("hub_employee"),
    )


def test_a_percent_a_manager_approved_is_not_asked_again_after_splitting(bar):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = open_check()
    discount(order, "50", operation="sale.order.set_discount_over_limit")
    assert charge_as_an_employee(split_the_beer(order).new_order).total == 110


def test_an_amount_a_manager_approved_is_not_asked_again_after_splitting(bar):
    run("sale.settings.update", {"max_discount_percent": 10})
    order = open_check()
    discount(order, amount=300, operation="sale.order.set_discount_over_limit")
    split = split_the_beer(order)
    # 3,00 € shared as 2,00 € and 2,20 €: 1,43 € and 1,57 €.
    assert (split.order.discount_amount, split.new_order.discount_amount) == (143, 157)
    assert charge_as_an_employee(split.new_order).total == 220 - 157
