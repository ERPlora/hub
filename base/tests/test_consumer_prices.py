"""What a customer pays for a price of the catalog, as a public page shows it: the price itself while the business's
prices carry the tax (Sales' «Prices include VAT», or without Sales), else with the tax of its category on top, as the
till charges one of it, whoever asks and without a right in Taxes."""

import pytest
from live.context import OperationContext, system_context

from base import activation
from base.consumer_prices import consumer_prices, consumer_total
from base.operations import call
from base.tenancy.context import use_hub
from base.tenancy.tests.business import HUB_DB, A

pytestmark = HUB_DB

GENERAL = "product.generic"
FOOD = "restaurant.food"


@pytest.fixture
def in_a(hub_a):
    with use_hub(hub_a):
        yield hub_a


def _visitor() -> OperationContext:
    return OperationContext(scope=A, actor=None, permissions=frozenset({"online_order.public"}), language="en")


def _sells_without_vat() -> None:
    call(system_context(A), "sale.settings.update", {"default_tax_included": False})


def test_without_vat_in_the_prices_each_comes_with_its_category_s_tax_as_the_till_charges_one(in_a):
    _sells_without_vat()
    priced = consumer_prices(_visitor())
    # 24,50 € at 21 % is 29,645 €: half a cent up, as Taxes rounds; 7,50 € at 10 % is 8,25 €.
    assert (priced(2450, GENERAL), priced(750, FOOD), priced(0, GENERAL)) == (2965, 825, 0)


def test_a_price_that_takes_off_takes_its_tax_off_too(in_a):
    # A set menu's course that costs 0,50 € less: 0,55 € less with the 10 % of food.
    _sells_without_vat()
    assert consumer_prices(_visitor())(-50, FOOD) == -55


def test_prices_that_carry_the_tax_are_what_the_customer_pays(in_a):
    priced = consumer_prices(_visitor())
    assert (priced(2450, GENERAL), priced(750, FOOD)) == (2450, 750)


def test_without_sales_the_prices_carry_the_tax_as_at_any_till(monkeypatch, in_a):
    _sells_without_vat()
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset({"sale"}))
    assert consumer_prices(_visitor())(2450, GENERAL) == 2450


def test_a_price_without_a_category_or_whose_category_has_no_rule_is_shown_as_it_is(in_a):
    # The till does not charge either until Taxes has a rule for it, so no tax is guessed.
    _sells_without_vat()
    priced = consumer_prices(_visitor())
    assert (priced(2450, None), priced(2450, ""), priced(2450, "nowhere.nothing")) == (2450, 2450, 2450)


def test_each_category_s_tax_is_read_once_per_amount(monkeypatch, in_a):
    _sells_without_vat()
    priced = consumer_prices(_visitor())
    asked = []
    import base.consumer_prices as module

    real = module.call
    monkeypatch.setattr(module, "call", lambda *args, **kwargs: asked.append(args[1]) or real(*args, **kwargs))
    assert [priced(2450, GENERAL) for _ in range(3)] == [2965] * 3
    assert asked == ["tax.rate.calculate"]


def test_the_parts_of_one_price_carry_each_its_own_tax(in_a):
    # A 6,00 € pack as its split leaves it: 4,15 € at 10 % and 1,85 € at 21 %.
    _sells_without_vat()
    assert consumer_total(_visitor())([(415, FOOD), (185, "retail.alcohol")]) == 457 + 224


def test_parts_of_two_categories_declared_alike_close_their_tax_once_as_the_till_does(in_a):
    # 0,15 € of food and 0,15 € of drink, both at 10 %: 0,03 € of tax over the two; each on its own would round to 0,02 €.
    _sells_without_vat()
    assert consumer_total(_visitor())([(15, FOOD), (15, "restaurant.drink")]) == 33


def test_parts_whose_category_has_no_rule_are_added_as_they_are(in_a):
    _sells_without_vat()
    total = consumer_total(_visitor())
    assert (total([(750, FOOD), (100, None), (50, "nowhere.nothing")]), total([])) == (825 + 150, 0)


def test_parts_of_prices_that_carry_the_tax_add_up_to_the_price(in_a):
    assert consumer_total(_visitor())([(415, FOOD), (185, GENERAL)]) == 600
