"""What a comped line gives away (SALE-F15). The line charges 0, and the till strikes through what it would have
charged without the comp: its price by its quantity, with its own discount and with its options, the one charged
on a child line included. A line that is not comped gives nothing away."""

import pytest
from live.context import system_context

from apps.modifier.tests.burger import dress
from apps.sale.tests.conftest import HUB_DB, A, run

pytestmark = HUB_DB


@pytest.fixture
def coffee(product):
    product("Coffee", "COF", 150, "restaurant.drink")


def comp(order_id: str, line_id: str, is_gift: bool = True):
    return run("sale.order.update_line", {"order_id": order_id, "line_id": line_id, "is_gift": is_gift})


def test_a_comped_line_charges_nothing_and_says_what_it_gives_away(coffee):
    order = run("sale.order.open", {"lines": [{"product": "COF", "quantity": "2"}]})
    ref = {"order_id": str(order.id), "line_id": str(order.lines[0].id)}
    run("sale.order.set_line_discount", {**ref, "discount_percent": "10"})

    comped = comp(**ref).lines[0]
    read = run("sale.order.get", {"order_id": str(order.id)}).lines[0]

    assert (comped.line_total, comped.gift_amount) == (0, 270)
    assert (read.line_total, read.gift_amount) == (0, 270)


def test_a_line_that_is_not_comped_gives_nothing_away(coffee):
    order = run("sale.order.open", {"lines": [{"product": "COF", "quantity": "2"}]})
    ref = {"order_id": str(order.id), "line_id": str(order.lines[0].id)}
    assert (order.lines[0].line_total, order.lines[0].gift_amount) == (300, 0)

    comp(**ref)
    charged_again = comp(**ref, is_gift=False).lines[0]

    assert (charged_again.line_total, charged_again.gift_amount) == (300, 0)


def test_a_comped_burger_gives_away_its_options_and_the_one_on_a_child_line(product):
    dish = product("Burger", "BUR", 800, "restaurant.food", initial_stock="10")
    options = dress(lambda name, data: run(name, data, system_context(A)), dish)
    order = run("sale.order.open", {"label": "Table 4"})

    check = run(
        "sale.order.add_line",
        {
            "order_id": str(order.id),
            "product": "BUR",
            "quantity": "1",
            "option_ids": [options["cheese"], options["soda"], options["rare"]],
            "is_gift": True,
        },
    )

    # 8,00 for the burger, 1,00 for its cheese and 2,00 for the soda on its child line.
    assert (check.lines[0].line_total, check.lines[0].gift_amount) == (0, 1100)
