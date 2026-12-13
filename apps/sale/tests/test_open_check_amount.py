"""What an open check comes to where it is listed (SALE-F14, SALE-F17): «Open checks» and the name of a check with no
title say the same figure the till's «Total» does, its ticket discount taken off, read from the very valuation that
charges it. A check that cannot be valued as it stands still takes its writes: the till says why when it is opened."""

import pytest
from live.errors import Conflict

from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB


@pytest.fixture
def bar(product):
    product("Beer", "BEE", 220, "restaurant.drink")
    product("Coffee", "COF", 150, "restaurant.drink")
    product("Water", "WAT", 200, "restaurant.drink")
    product("Juice", "JUI", 180, "restaurant.drink")


def open_check(*lines, **more):
    return run("sale.order.open", {"lines": [{"product": sku, "quantity": qty} for sku, qty in lines], **more})


def ref(order) -> dict:
    return {"order_id": str(order.id)}


def discount(order, percent: str = "0", amount: int = 0):
    return run("sale.order.set_discount", {**ref(order), "discount_percent": percent, "discount_amount": amount})


def listed(order) -> int:
    [row] = [row for row in run("sale.order.list", {"status": "open"}).rows if row.id == order.id]
    return row.provisional_total


def till_total(order) -> int:
    return run("sale.checkout.preview", ref(order)).total


def test_open_checks_list_a_check_with_its_ticket_discount_taken_off(bar):
    order = open_check(("WAT", "1"), label="Ana — terrace")
    discount(order, "10")
    assert (listed(order), till_total(order)) == (180, 180)


def test_a_table_with_a_comp_and_a_ticket_discount_says_what_the_till_charges(bar):
    order = open_check(("BEE", "2"), ("COF", "1"))
    comped = order.lines[1]
    run("sale.order.update_line", {**ref(order), "line_id": str(comped.id), "is_gift": True, "gift_reason": "Regular"})
    discount(order, "10")
    assert (listed(order), till_total(order)) == (396, 396)


def test_a_fixed_ticket_amount_comes_off_too(bar):
    order = open_check(("WAT", "1"))
    discount(order, amount=50)
    assert (listed(order), till_total(order)) == (150, 150)


def test_the_ticket_discount_comes_off_the_lines_already_discounted(bar):
    order = open_check(("BEE", "3"), ("COF", "1"))
    run("sale.order.set_line_discount", {**ref(order), "line_id": str(order.lines[0].id), "discount_percent": "15"})
    discount(order, "12.5", 30)
    assert listed(order) == till_total(order)
    assert listed(order) != 3 * 220 + 150


def test_without_vat_in_the_prices_the_list_says_the_total_with_its_vat(bar):
    run("sale.settings.update", {"default_tax_included": False})
    order = open_check(("WAT", "2"))
    discount(order, "10")
    assert listed(order) == till_total(order)
    assert listed(order) > 360


def test_taking_the_discount_off_brings_the_full_amount_back(bar):
    order = open_check(("WAT", "1"))
    discount(order, "10", 20)
    assert discount(order).provisional_total == 200


def test_after_charging_part_of_a_discounted_check_it_lists_what_is_left(bar, without_kitchen):
    order = open_check(("BEE", "1"), ("WAT", "1"))
    discount(order, "10")
    beer = order.lines[0]
    run(
        "sale.sale.complete",
        {"idempotency_key": "open-amount-part", **ref(order), "line_ids": [str(beer.id)], "payments": [{"method": "card"}]},
    )
    assert (listed(order), till_total(order)) == (180, 180)


def test_a_check_with_no_title_is_named_by_its_total(bar):
    discounted, juice = open_check(("WAT", "1")), open_check(("JUI", "1"))
    discount(discounted, "10")
    rows = run("sale.order.names", {"order_ids": [str(discounted.id), str(juice.id)]}).rows
    amounts = {row.order_id: row.name.split(" · ")[0] for row in rows}
    assert amounts[discounted.id] == amounts[juice.id]


def test_a_check_that_cannot_be_valued_still_takes_its_writes(bar):
    order = open_check(("WAT", "1"), ("JUI", "1"))
    discount(order, amount=300)
    # A fixed amount bigger than what is left: the line goes, the till refuses the charge and says why.
    removed = run("sale.order.remove_line", {**ref(order), "line_id": str(order.lines[0].id)})
    assert removed.provisional_total == 180
    with pytest.raises(Conflict) as refusal:
        till_total(order)
    assert refusal.value.code == "sale.discount_out_of_range"


def test_a_line_without_a_tax_rule_is_still_added(bar, product):
    run("tax.category.create", {"key": "own.flowers", "name": "Fresh flowers"})
    product("Roses", "ROS", 900, "own.flowers")
    order = open_check(("WAT", "1"))
    added = run("sale.order.add_line", {**ref(order), "product": "ROS"})
    assert added.provisional_total == 1100
    with pytest.raises(Conflict) as refusal:
        till_total(order)
    assert refusal.value.code == "sale.no_tax_rule"
