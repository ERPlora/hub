"""What a customer sees on the order page is what the till charges (ONLINE_ORDER-F09, F11, F14): in a business whose
prices do not carry VAT (Sales › Settings, «Prices include VAT» off) each price on the menu comes with its VAT, and an
order's total is the till's, to the cent. With prices that carry it, as every business starts, nothing changes."""

import pytest

from apps.combo.tests.conftest import GENERIC, make_product
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check

from .conftest import HUB_DB, ctx_for, dish, employee, run, visitor, week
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
