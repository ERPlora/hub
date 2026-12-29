"""What happened to each row of a bulk creation, and each unit of measure, reach the assistant's model in words, never by
codes such as «skipped» or «ud»."""

import pytest
from django.utils import translation

from apps.inventory.models import Unit
from base.tests.screen_read import read_as

ROWS = {"ready": "Por crear", "created": "Se creó", "skipped": "Ya existía", "failed": "Falló"}


@pytest.mark.parametrize("operation", ["inventory.product.bulk_create", "inventory.category.bulk_create"])
@pytest.mark.parametrize("code", list(ROWS))
def test_what_happened_to_each_row_reaches_the_model_in_words(operation, code):
    assert read_as(operation, {"rows": [{"status": code}]}, "es") == {"rows": [{"status": ROWS[code]}]}


@pytest.mark.parametrize("unit", list(Unit))
def test_each_unit_reaches_the_model_as_a_products_unit_is_named(unit):
    with translation.override("es"):
        said = str(unit.label)
    assert read_as("inventory.unit.list", {"rows": [{"code": unit.value}]}, "es") == {"rows": [{"code": said}]}
