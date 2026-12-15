"""The barcode label of a product sold by a measure says what its price is for (INVENTORY-F25, hub#3632): the label
carries ``price_per`` beside the price, «kg» for the prawns at 32 € a kilo, and the device prints «32,00 € / kg». A
price for units carries nothing there, so its label prints the price alone."""

from dataclasses import replace

import pytest
from live.operations import get

from apps.printing.models import PrintJob

from .conftest import HUB_DB, ctx_for

pytestmark = HUB_DB

TAX = "product.generic"


def run(name, data, language="en"):
    op = get(name)
    return op(replace(ctx_for(), language=language), op.input.model_validate(data))


def label_of(product: dict, language: str) -> dict:
    """What the label of a product made of ``product`` carries, asked by someone who reads ``language``: the paper is
    printed in their language, its quantity too («0,5 l»)."""
    run("printing.printer.create", {"name": "Labels", "kind": "network", "address": "192.168.1.50", "usage": "label"})
    created = run("inventory.product.create", {"name": "Prawns", "sku": "GAM", "tax_category_key": TAX, **product})
    out = run("inventory.product.print_label", {"id": str(created.id)}, language)
    return PrintJob.objects.get(pk=out.job_id).document


@pytest.mark.parametrize(
    ("product", "language", "per"),
    [
        ({"price": 3200, "unit": "kg"}, "es", "kg"),
        ({"price": 650, "unit": "g", "price_quantity": "100", "pricing_unit": "g"}, "es", "100 g"),
        ({"price": 900, "unit": "l", "price_quantity": "0.5", "pricing_unit": "l"}, "es", "0,5 l"),
        ({"price": 900, "unit": "l", "price_quantity": "0.5", "pricing_unit": "l"}, "en", "0.5 l"),
        ({"price": 220}, "es", ""),
    ],
)
def test_the_label_says_what_the_price_is_for(product, language, per):
    document = label_of(product, language)
    assert (document["price"], document["price_per"], document["locale"]) == (product["price"] / 100, per, language)
