"""Whether a price is for a product or a service reaches the assistant's model as the items of a price list say it
(PRICING-F03), and the list of items takes that name back as its filter."""

import json
from pathlib import Path

import pytest
from django.apps import apps

from base.tests.screen_read import read_as

LOCALE = Path(apps.get_app_config("pricing").path) / "frontend" / "locale"


def on_screen(language: str) -> dict[str, str]:
    return json.loads((LOCALE / f"{language}.json").read_text(encoding="utf-8"))["pricing"]["items"]["kind"]


@pytest.mark.parametrize("operation", ["pricing.price.resolve", "pricing.price_item.add", "pricing.price_item.get"])
def test_what_a_price_is_for_reaches_the_model_as_the_items_of_a_list_say_it(operation):
    said = on_screen("es")
    assert read_as(operation, {"kind": "product"}, "es") == {"kind": said["product"]}
    assert read_as(operation, {"kind": "service"}, "es") == {"kind": said["service"]}


def test_the_items_of_a_list_name_what_each_price_is_for():
    said = on_screen("es")
    rows = {"rows": [{"kind": "service"}, {"kind": "product"}]}
    assert read_as("pricing.price_item.list", rows, "es") == {"rows": [{"kind": said["service"]}, {"kind": said["product"]}]}
