"""A new price alone of a product sold by weight: the card said «Precio: 50,00 €», since the write sends no unit when
only the price changes. It says the unit the price is for as the product has it («Precio por kg: 50,00 €»), as the till
writes «50,00 € / kg», read as whoever asks; what the write does send goes over what the product has."""

import pytest
from live.context import Scope
from live.operations import get

from apps.inventory.models import Product
from apps.inventory.tests.conftest import HUB_DB, ctx_for, ctx_with
from base import assistant
from base.tenancy.context import use_hub

pytestmark = HUB_DB

UPDATE = "inventory.product.update"


def shown(arguments: dict, datum: str = "price", language: str = "es", ctx=None) -> dict:
    card = assistant.cards.card(get(UPDATE), arguments, language, ctx or ctx_for())
    return next(field for field in card["fields"] if field["name"] == datum)


def prawns() -> Product:
    return Product.objects.create(name="Gambas", sku="GAM", price=4500, unit="kg", pricing_unit="kg")


@pytest.mark.parametrize(("language", "label"), [("es", "Precio por kg"), ("en", "Price per kg")])
def test_a_new_price_alone_of_a_product_sold_by_the_kilo_says_its_unit(language, label):
    said = shown({"id": str(prawns().id), "price": 5000}, language=language)
    assert said == {"name": "price", "label": label, "kind": "money", "value": 5000, "titled": True}


def test_whoever_may_change_products_without_seeing_them_is_told_the_unit_too():
    """A role of the business's own that changes products and sees none: the card reads the product with the
    permission to change it."""
    person = ctx_with("base.view_home", "inventory.change_product")
    assert shown({"id": str(prawns().id), "price": 5000}, ctx=person)["label"] == "Precio por kg"


def test_a_product_named_by_its_name_says_its_unit_too():
    prawns()
    assert shown({"product": "Gambas", "price": 5000})["label"] == "Precio por kg"


def test_a_price_per_100_g_says_so():
    ham = Product.objects.create(name="Jamón", sku="JAM", price=250, unit="g", pricing_unit="g", price_quantity=100)
    assert shown({"id": str(ham.id), "price": 300})["label"] == "Precio por 100 g"


def test_what_the_write_sends_goes_over_what_the_product_has():
    said = shown({"id": str(prawns().id), "price": 450, "pricing_unit": "g", "price_quantity": "100"})
    assert said["label"] == "Precio por 100 g"


def test_units_sent_empty_are_the_products_too():
    """The model may send each datum it leaves as it is as null, which the change takes as not sent."""
    ham = Product.objects.create(name="Jamón", sku="JAM", price=250, unit="g", pricing_unit="g", price_quantity=100)
    unsent = {"unit": None, "pricing_unit": None, "price_quantity": None}
    assert shown({"id": str(ham.id), "price": 300, **unsent})["label"] == "Precio por 100 g"


def test_a_new_price_of_a_product_sold_by_the_unit_is_said_alone():
    coffee = Product.objects.create(name="Café", sku="CAF", price=150)
    assert "titled" not in shown({"id": str(coffee.id), "price": 180})


def test_a_new_cost_alone_says_the_unit_of_its_stock():
    assert shown({"id": str(prawns().id), "cost": 3000}, "cost")["label"].endswith(" por kg")


def test_nothing_is_read_for_whoever_may_neither_read_nor_change_the_product():
    """Who may neither read the product nor change it (one who only counts stock) gets no unit read for them: the
    price goes alone."""
    blind = ctx_with("base.view_home", "inventory.adjust_stock")
    assert "titled" not in shown({"id": str(prawns().id), "price": 5000}, ctx=blind)


def test_an_automations_card_reads_nothing():
    """Without a person at hand (the card of an automation's step) no product is read for anybody."""
    card = assistant.cards.card(get(UPDATE), {"id": str(prawns().id), "price": 5000}, "es")
    assert "titled" not in next(field for field in card["fields"] if field["name"] == "price")


def test_a_product_of_another_business_names_no_unit(hub_a, hub_b):
    """Each business in its own database: a product of A sold by the kilo is no unit for a card of B."""
    in_a, in_b = ctx_for(scope=Scope("host", hub_a.slug)), ctx_for(scope=Scope("host", hub_b.slug))
    with use_hub(hub_a):
        product = prawns()
        assert shown({"id": str(product.id), "price": 5000}, ctx=in_a)["label"] == "Precio por kg"  # positive control
    with use_hub(hub_b):
        assert "titled" not in shown({"id": str(product.id), "price": 5000}, ctx=in_b)
