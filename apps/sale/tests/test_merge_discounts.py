"""Joining two checks changes nothing that is owed (SALE-F24, TABLE-F16): the check that stays comes to what both
came to. Each check's ticket discount stays with its own lines, fixed amounts add up, and what a manager approved is
not asked again at the charge (SALE-F14)."""

from decimal import Decimal

import pytest
from live.errors import Conflict

from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB


@pytest.fixture
def bar(product):
    product("Beer", "BEE", 220, "restaurant.drink")
    product("Water", "WAT", 200, "restaurant.drink")


def open_check(*skus: str):
    return run("sale.order.open", {"lines": [{"product": sku} for sku in skus]})


def ref(order) -> dict:
    return {"order_id": str(order.id)}


def discount(order, percent: str = "0", amount: int = 0, *, operation: str = "sale.order.set_discount"):
    run(operation, {**ref(order), "discount_percent": percent, "discount_amount": amount})


def merge(source, target):
    return run("sale.order.merge", {"from_order_id": str(source.id), "to_order_id": str(target.id)})


def till_total(order) -> int:
    return run("sale.checkout.preview", ref(order)).total


def percents(order) -> dict[str, Decimal]:
    return {line.name: line.discount_percent for line in order.lines}


def test_the_ticket_discount_of_the_joined_check_stays_with_its_lines(bar):
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_9, "10")
    merged = merge(table_9, table_10)
    assert (merged.provisional_total, till_total(merged)) == (198 + 200, 398)
    assert percents(merged) == {"Water": 0, "Beer": 10}
    assert [line.line_total for line in merged.lines] == [200, 198]
    assert merged.discount_percent == 0


def test_the_ticket_discount_of_the_check_that_stays_does_not_reach_the_lines_that_join_it(bar):
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_10, "10")
    merged = merge(table_9, table_10)
    assert (merged.provisional_total, till_total(merged)) == (220 + 180, 400)
    assert percents(merged) == {"Water": 10, "Beer": 0}
    assert merged.discount_percent == 0


def test_two_checks_with_the_same_ticket_discount_keep_it_on_the_whole_check(bar):
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_9, "10")
    discount(table_10, "10")
    merged = merge(table_9, table_10)
    assert (merged.provisional_total, till_total(merged)) == (198 + 180, 378)
    assert percents(merged) == {"Water": 0, "Beer": 0}
    assert merged.discount_percent == 10


def test_a_line_discount_compounds_with_its_checks_ticket_discount(bar):
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    [beer] = table_9.lines
    run("sale.order.set_line_discount", {**ref(table_9), "line_id": str(beer.id), "discount_percent": "10"})
    discount(table_9, "10")
    merged = merge(table_9, table_10)
    # 2,20 € less 10 % and 10 % again is 1,78 €: the line carries 19 %.
    assert (merged.provisional_total, till_total(merged)) == (178 + 200, 378)
    assert percents(merged)["Beer"] == 19


def test_fixed_ticket_amounts_add_up(bar):
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_9, amount=50)
    discount(table_10, amount=30)
    merged = merge(table_9, table_10)
    assert (merged.provisional_total, till_total(merged)) == (170 + 170, 340)
    assert merged.discount_amount == 80


def charge_as_an_employee(order):
    return run(
        "sale.sale.complete",
        {"idempotency_key": "pos-merge-0001", "order_id": str(order.id), "payments": [{"method": "card"}]},
        ctx_for("hub_employee"),
    )


def test_a_percent_a_manager_approved_is_not_asked_again_after_joining(bar):
    run("sale.settings.update", {"max_discount_percent": 10})
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_9, "50", operation="sale.order.set_discount_over_limit")
    merged = merge(table_9, table_10)
    assert charge_as_an_employee(merged).total == 110 + 200


def test_an_amount_a_manager_approved_is_not_asked_again_after_joining(bar):
    run("sale.settings.update", {"max_discount_percent": 10})
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    discount(table_9, amount=150, operation="sale.order.set_discount_over_limit")
    discount(table_10, "5")
    merged = merge(table_9, table_10)
    # The approval is of the amount: it approves no line's own discount.
    assert [line.discount_approved for line in merged.lines] == [False, False]
    assert charge_as_an_employee(merged).total == 190 + 220 - 150


def test_a_line_left_above_the_maximum_by_both_discounts_asks_a_manager_at_the_charge(bar):
    run("sale.settings.update", {"max_discount_percent": 10})
    table_9, table_10 = open_check("BEE"), open_check("WAT")
    [beer] = table_9.lines
    run("sale.order.set_line_discount", {**ref(table_9), "line_id": str(beer.id), "discount_percent": "10"})
    discount(table_9, "10")
    merged = merge(table_9, table_10)
    # Nobody approved the 19 % the beer's line now carries, and the maximum is 10 %.
    with pytest.raises(Conflict) as refusal:
        charge_as_an_employee(merged)
    assert refusal.value.code == "sale.discount_over_limit"
    charge = {"idempotency_key": "pos-merge-0002", "order_id": str(merged.id), "payments": [{"method": "card"}]}
    assert run("sale.sale.complete_over_limit", charge).total == 178 + 200
