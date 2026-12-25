"""The bill taken to the table says its discounts as its window does (SALE-F21, SALE-F14): each line at its price, a line
with a discount of its own says it under it, and the check's discount goes in its own row with what it takes off, so,
with prices with VAT, the lines less the discount make the total."""

import pytest
from django.utils import translation

from apps.printing import documents
from apps.sale import paper
from apps.sale.tests.check_discounts import discount, ref
from apps.sale.tests.conftest import HUB_DB, run

pytestmark = HUB_DB

LETTERHEAD = {"name": "Bar Ana SL", "tax_id": "B12345674", "lines": ["Calle Mayor 1"]}


@pytest.fixture
def coffee_boxes(product):
    product("Coffee box", "BOX", 1000, "restaurant.food")
    product("Water", "WAT", 200, "restaurant.drink")


def open_check(lines=(("BOX", "2"),)):
    return run("sale.order.open", {"lines": [{"product": sku, "quantity": qty} for sku, qty in lines], "label": "Table 4"})


def bill(order) -> dict:
    valued = run("sale.checkout.preview", ref(order))
    with translation.override("es"):
        document = paper.bill(valued, label="Table 4", letterhead=LETTERHEAD, decimals=2)
    assert documents.problems("prebill", document) is None
    return document


def test_a_check_discount_goes_in_its_own_row_and_the_lines_keep_their_price(coffee_boxes):
    order = open_check()
    discount(order, "10")
    document = bill(order)
    assert [(item["name"], item["total"]) for item in document["items"]] == [("Coffee box", 20.0)]
    assert (document["discount"], document["total"]) == (2.0, 18.0)


def test_with_a_fixed_amount_the_lines_less_the_discount_make_the_total(coffee_boxes):
    order = open_check((("BOX", "1"), ("WAT", "1")))
    discount(order, amount=150)
    document = bill(order)
    assert [item["total"] for item in document["items"]] == [10.0, 2.0]
    assert round(sum(item["total"] for item in document["items"]) - document["discount"], 2) == document["total"] == 10.5


def test_a_line_with_its_own_discount_says_it_under_it(coffee_boxes):
    order = open_check()
    run("sale.order.set_line_discount", {**ref(order), "line_id": str(order.lines[0].id), "discount_percent": "20"})
    [item] = bill(order)["items"]
    assert (item["total"], item["modifiers"]) == (16.0, ["Descuento −20 %"])


def test_a_bill_without_discounts_has_no_discount_row(coffee_boxes):
    document = bill(open_check())
    assert "discount" not in document
    assert "modifiers" not in document["items"][0]
