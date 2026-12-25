"""Reading a fixed value of a file by its code or by the name the app shows for it."""

import pytest
from django.db import models
from django.utils import translation

from apps.customer.models import Customer
from base.choice_names import choice_named, codes_by_name


@pytest.mark.parametrize("language", ["en", "es"])
@pytest.mark.parametrize(
    ("written", "code"),
    [
        ("at_risk", "at_risk"),
        (" AT_RISK ", "at_risk"),
        ("At risk", "at_risk"),
        ("en riesgo", "at_risk"),
        ("1ª compra", "first_purchase"),
        ("boss", ""),
        ("", ""),
    ],
)
def test_a_value_is_read_by_its_code_or_its_name_in_any_language_of_the_hub(language, written, code):
    with translation.override(language):
        assert choice_named(Customer.Stage, written) == code


def test_accents_do_not_matter():
    assert choice_named(Customer.Source, "Teléfono") == choice_named(Customer.Source, "telefono") == "phone"


def test_a_code_wins_over_another_values_name():
    class Size(models.TextChoices):
        SMALL = "s", "M"
        MEDIUM = "m", "Medium"

    assert codes_by_name(Size.choices) == {"s": "s", "m": "m", "medium": "m"}
