"""Asked for a photo, the shared library's images are offered by their title (COMBO-F14, INVENTORY-F30, SERVICE-F34):
what brings them says that each one comes with its title and that its reference (catalog:<folder>/<name>) only sets it,
with which write."""

import pytest
from live.operations import get

from base.operation_description import description_of


@pytest.mark.parametrize(
    ("name", "setter"),
    (
        ("combo.combo.suggest_image", "combo.combo.set_image"),
        ("inventory.product.suggest_image", "inventory.product.set_image"),
        ("service.service.suggest_image", "service.service.set_image"),
    ),
)
def test_a_suggestion_sets_none_and_names_the_write_that_sets_the_picked_one(name, setter):
    told = " ".join(description_of(get(name)).split())

    assert "best matches for its name first, each with its title and" in told
    assert "sets none" in told and setter in told


def test_the_search_brings_the_best_match_first_by_its_title_and_the_reference_only_sets_it():
    told = " ".join(description_of(get("base.catalog_image.search")).split())

    assert "The best match first" in told
    assert "Each image goes by its title" in told and "its reference only serves to set it" in told
