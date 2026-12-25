"""What the order a customer is about to send comes to, asked before sending it (ONLINE_ORDER-F04, F09, F14): the same
lines and the same valuation as the send, as the till charges them, without saving anything."""

import pytest
from live.errors import Conflict, NotFound

from apps.combo.tests.conftest import GENERIC, make_product
from apps.online_order.models import Order

from .conftest import HUB_DB, ctx_for, dish, run, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def quote(*lines: dict, **more):
    return run("online_order.public.quote", {"lines": list(lines), **more}, visitor())


@pytest.fixture
def paper():
    return {
        "folios": make_product("Paper box", price=2450, sku="FOL", tax=GENERIC),
        "pen": make_product("Pen", price=1250, sku="PEN", tax=GENERIC),
    }


@pytest.fixture
def without_vat():
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))


def test_without_vat_in_the_prices_an_order_comes_to_what_the_till_charges(without_vat, pickup_on, paper, spy_operations):
    called = spy_operations()
    # 49,50 € of dishes at 21 %, closed once: 49,50 + 10,40 €; the menu's 15,13 € twice and 29,65 € would be 59,91 €.
    asked = quote(dish(paper["pen"], 2), dish(paper["folios"]))
    assert (asked.dishes, asked.total, sum(asked.lines), asked.delivery_fee) == (5990, 5990, 5990, 0)
    assert Order.objects.count() == 0
    assert {kind for _name, kind in called} == {"query"}


def test_a_delivery_adds_its_zone_s_charge_as_the_till_does(without_vat, delivery_on, paper, centre):
    asked = quote(dish(paper["pen"]), postal_code="28001")
    assert (asked.dishes, asked.lines, asked.delivery_fee, asked.total) == (1513, [1513], 275, 1513 + 275)
    elsewhere = quote(dish(paper["pen"]), postal_code="08001")
    assert (elsewhere.dishes, elsewhere.total) == (1513, 1513)


def test_with_prices_that_carry_vat_an_order_comes_to_its_dishes(table_code, paper):
    asked = quote(dish(paper["pen"], 2), dish(paper["folios"]), code=table_code)
    assert (asked.dishes, asked.lines, asked.total) == (4950, [2500, 2450], 4950)


def test_a_dish_the_menu_no_longer_offers_is_refused_under_its_line(pickup_on, paper, dishes):
    with pytest.raises(Conflict) as refused:
        quote(dish(paper["pen"]), dish(dishes["staff_meal"]))
    assert (refused.value.code, list(refused.value.fields)) == ("online_order.not_on_menu", ["lines.1"])


def test_a_code_that_is_no_table_s_is_refused_as_the_menu_refuses_it(paper):
    with pytest.raises(NotFound):
        quote(dish(paper["pen"]), code="not-a-code")


def test_without_a_table_and_with_ordering_ahead_off_nothing_is_priced(paper):
    with pytest.raises(Conflict) as refused:
        quote(dish(paper["pen"]))
    assert refused.value.code == "online_order.pickup_off"
