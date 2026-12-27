"""The tax categories: the list's filters and sort, the columns of its rows, and a new one."""

import pytest

from apps.tax.schemas.aliases import AliasOut
from apps.tax.schemas.categories import (
    CategoryIn,
    CategoryListIn,
    CategoryNamedOut,
    CategoryOut,
    CategoryRefIn,
    CategoryRowOut,
    CategoryRenameIn,
)

from .schema_checks import invalid_fields


def test_category_list_filters_and_sort():
    params = CategoryListIn()
    assert params.model_dump() == {
        "limit": 50,
        "offset": 0,
        "search": None,
        "key": None,
        "name": None,
        "display_name": None,
        "display_description": None,
        "is_system": None,
        # The active ones to begin with: what another app offers to choose (TAX-F21).
        "status": "active",
        "sort": "key",
        "dir": "asc",
        # No country: the rate column is read in the business's jurisdiction (TAX-F11).
        "country_code": None,
        "region_code": None,
    }
    assert invalid_fields(CategoryListIn, country_code="ES", region_code="PT-20") == {
        "region_code"
    }
    for sort in (
        "key",
        "name",
        "display_name",
        "display_description",
        "is_system",
        "is_active",
        "id",
    ):
        assert CategoryListIn(sort=sort).sort == sort
    assert invalid_fields(CategoryListIn, sort="rate_pct") == {"sort"}
    assert [CategoryListIn(status=status).status for status in ("active", "inactive", "all")] == [
        "active",
        "inactive",
        "all",
    ]
    assert invalid_fields(CategoryListIn, status="archived") == {"status"}


def test_the_rows_carry_the_columns_of_the_screens():
    assert list(CategoryOut.model_fields) == [
        "id", "key", "name", "description", "display_name", "display_description", "is_system", "is_active",
    ]  # fmt: skip
    assert list(CategoryRowOut.model_fields)[-3:] == ["rate_pct", "operation_class", "rate_label"]
    assert list(CategoryNamedOut.model_fields) == [*CategoryOut.model_fields, "label"]
    assert list(AliasOut.model_fields) == [
        "id", "alias", "tax_category_key", "tax_category_name", "source", "is_active",
    ]  # fmt: skip


def test_category_in():
    category = CategoryIn(key="product.books", name="  Books ")
    assert (category.key, category.name, category.description, category.is_system) == (
        "product.books",
        "Books",
        "",
        False,
    )
    assert invalid_fields(CategoryIn, key="product.books", name=" ") == {"name"}
    assert invalid_fields(CategoryIn, key="product.books", name="x" * 256) == {"name"}
    assert invalid_fields(
        CategoryIn, key="product.books", name="x", description="x" * 1001
    ) == {"description"}


@pytest.mark.parametrize("key", ["Product", "1x", "product-books", "x" * 81, ""])
def test_a_new_category_key_has_the_canonical_shape(key):
    assert invalid_fields(CategoryIn, key=key, name="Books") == {"key"}


def test_a_category_is_named_to_change_it_and_its_key_is_never_a_new_one():
    assert CategoryRefIn(tax_category_key=" Libros ").tax_category_key == "Libros"
    assert invalid_fields(CategoryRefIn, tax_category_key=" ") == {"tax_category_key"}
    change = CategoryRenameIn(tax_category_key="product.books", name="  Books ")
    assert change.model_dump() == {"tax_category_key": "product.books", "name": "Books", "description": None}
    assert list(CategoryRenameIn.model_fields) == ["tax_category_key", "name", "description"]
    assert invalid_fields(CategoryRenameIn, tax_category_key="product.books", name=" ") == {"name"}
    assert invalid_fields(CategoryRenameIn, tax_category_key="product.books", name="x" * 256) == {"name"}
    assert invalid_fields(CategoryRenameIn, tax_category_key="product.books", description="x" * 1001) == {"description"}


def test_correcting_says_what_is_kept_and_what_is_cleared():
    # The assistant reads these: a text left out keeps it; an empty description clears it (a name cannot be empty).
    fields = CategoryRenameIn.model_fields
    assert fields["name"].description == "The new name; left out, it is kept."
    assert fields["description"].description == "The new description; left out, it is kept, and empty, it is cleared."
    assert CategoryRenameIn(tax_category_key="product.books", description="").description == ""
    assert CategoryRenameIn(tax_category_key="product.books").description is None
