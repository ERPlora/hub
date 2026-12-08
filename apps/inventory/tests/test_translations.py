"""The translation of a product or a category into the other language of the public pages (INVENTORY-F38).

The tests run for a business that writes in English (the default), so its translation is in Spanish.
"""

import pytest
from pydantic import ValidationError

from apps.inventory.models import Category
from apps.inventory.schemas.categories import CategoryIn, CategoryPatchIn
from apps.inventory.schemas.products import ProductIn
from apps.inventory.tests.test_services import TAX, create, general, run, update  # noqa: F401 - the tax fixture
from apps.inventory.translations import other_language

from .conftest import HUB_DB

pytestmark = HUB_DB


def test_the_translation_goes_to_the_language_the_business_does_not_write_in():
    assert other_language("es") == "en"
    assert other_language("en") == "es"
    assert other_language("") == "es"


def test_a_product_is_created_with_its_translation_in_the_other_language():
    created = create("Iced coffee", "CAF-1", translated_name="Café helado", translated_description="Café en frío")

    assert (created.translated_name, created.translated_description, created.translation_language) == (
        "Café helado",
        "Café en frío",
        "es",
    )


def test_a_product_without_a_translation_says_none():
    created = create("Tea", "TEA-1")

    assert (created.translated_name, created.translated_description) == (None, None)
    assert created.translation_language == "es"


def test_editing_the_name_keeps_the_translation_of_the_product():
    created = create("Tea", "TEA-1", translated_name="Té")

    updated = update(created.id, name="Green tea")

    assert (updated.name, updated.translated_name) == ("Green tea", "Té")


def test_an_empty_translation_clears_the_translation_of_the_product():
    created = create("Tea", "TEA-1", translated_name="Té")

    cleared = update(created.id, translated_name="")

    assert cleared.translated_name is None


def test_a_product_translation_longer_than_its_name_limit_is_refused_by_the_schema():
    with pytest.raises(ValidationError):
        ProductIn(name="Tea", sku="TEA-1", price=100, tax_category_key=TAX, translated_name="x" * 201)


def test_a_category_is_created_with_its_translation_in_the_other_language():
    created = run(
        "inventory.category.create",
        CategoryIn(name="Desserts", tax_category_key=TAX, translated_name="Postres"),
    )

    assert (created.translated_name, created.translation_language) == ("Postres", "es")


def test_editing_a_category_name_keeps_its_translation():
    created = run(
        "inventory.category.create",
        CategoryIn(name="Desserts", tax_category_key=TAX, translated_name="Postres"),
    )

    renamed = run("inventory.category.update", CategoryPatchIn(id=created.id, name="Sweets"))

    assert (renamed.name, renamed.translated_name) == ("Sweets", "Postres")
    assert Category.objects.get().translations == {"es": {"name": "Postres"}}


def test_a_category_translation_longer_than_its_name_limit_is_refused_by_the_schema():
    with pytest.raises(ValidationError):
        CategoryIn(name="Desserts", translated_name="x" * 101)
