"""An order's lines as the menu prices them, and what they come to as the till charges them: Sales' own valuation of the
same lines it is given when the order is accepted, with a delivery's charge as its own line."""

import pytest

from apps.combo.tests.conftest import GENERIC, make_product
from apps.online_order.order_prices import charged, priced_lines
from apps.online_order.schemas import SendLineIn
from apps.online_order.services import order_caller

from .conftest import HUB_DB, ctx_for, dish, run, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def _lines(*lines: dict, channel: str = "takeaway"):
    return priced_lines(order_caller(visitor()), [SendLineIn.model_validate(line) for line in lines], channel)


@pytest.fixture
def pen():
    return make_product("Pen", price=1250, sku="PEN", tax=GENERIC)


def test_without_vat_in_the_prices_the_lines_come_to_their_total_with_the_vat_as_the_till_closes_it(pen):
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))
    lines, dishes = _lines(dish(pen, 2))
    # The menu prices the line without the VAT, as the till keeps it; the till adds 21 % once on the 25,00 €.
    assert ([(line.unit_price, line.quantity) for line in lines], dishes) == ([(1250, 2)], 2500)
    assert charged(order_caller(visitor()), lines, dishes) == 2500 + 525


def test_a_delivery_charge_is_a_line_of_its_own_at_the_delivery_tax(pen):
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))
    lines, dishes = _lines(dish(pen), channel="delivery")
    assert charged(order_caller(visitor()), lines, dishes, delivery_fee=250) == 1513 + 275


def test_with_prices_that_carry_vat_the_lines_come_to_their_amounts(pen):
    lines, dishes = _lines(dish(pen, 2))
    assert charged(order_caller(visitor()), lines, dishes, delivery_fee=250) == 2 * 1250 + 250
