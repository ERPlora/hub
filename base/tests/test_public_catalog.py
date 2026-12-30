"""An item of the catalog a business shows its customers, whatever shows it (the website, WhatsApp), and its price in
words."""

from decimal import Decimal

import pytest
from django.utils import translation

from base.public_catalog import price_label, product_item, service_item


def as_it_is(amount: int, category_key: str | None) -> int:
    """The pricer of a business whose prices carry the tax: each price as it is."""
    return amount


def test_a_service_brings_what_it_always_brought():
    row = type(
        "Row", (), {"name": "Cut", "price": 1500, "pricing_type": "from", "duration_minutes": 30, "tax_category_key": None}
    )()

    assert service_item(row, as_it_is) == {"name": "Cut", "price": 1500, "price_kind": "from", "minutes": 30}


def test_a_product_without_a_price_shows_none():
    row = type(
        "Row",
        (),
        {
            "name": "Pan",
            "price": 0,
            "description": "",
            "image_url": "",
            "allergens": ["gluten"],
            "price_quantity": Decimal("1.000"),
            "pricing_unit": "ud",
            "tax_category_key": None,
        },
    )()

    assert product_item(row, as_it_is)["price_kind"] == "none"


@pytest.mark.parametrize(
    ("item", "said"),
    [
        ({"price": 1500, "price_kind": "fixed"}, "15,00\xa0€"),
        ({"price": 3200, "price_kind": "fixed", "price_quantity": "1", "pricing_unit": "kg"}, "32,00\xa0€ / kg"),
        ({"price": 4000, "price_kind": "from"}, "Desde 40,00\xa0€"),
        ({"price": 2000, "price_kind": "hourly"}, "20,00\xa0€ / hora"),
        ({"price": 0, "price_kind": "free"}, "Gratis"),
        ({"price": 0, "price_kind": "none"}, ""),
    ],
)
def test_a_price_is_said_as_its_customers_read_it(item, said):
    with translation.override("es"):
        assert price_label(item, "EUR") == said
