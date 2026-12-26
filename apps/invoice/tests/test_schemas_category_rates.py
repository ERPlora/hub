"""What a sheet may ask of its tax categories: as many as the rows a document holds, on a date or on none."""

import datetime as dt

import pytest
from pydantic import ValidationError

from apps.invoice.schemas.blocks import MAX_ROWS
from apps.invoice.schemas.category_rates import CategoryRatesIn


def test_a_sheet_with_nothing_of_the_catalog_asks_for_no_category_and_no_date():
    asked = CategoryRatesIn()
    assert (asked.categories, asked.date) == ([], None)


def test_the_date_is_a_day():
    assert CategoryRatesIn(date="2026-12-10").date == dt.date(2026, 12, 10)
    with pytest.raises(ValidationError):
        CategoryRatesIn(date="tomorrow")


def test_it_asks_for_no_more_categories_than_a_document_has_rows():
    assert len(CategoryRatesIn(categories=["product.generic"] * MAX_ROWS).categories) == MAX_ROWS
    with pytest.raises(ValidationError):
        CategoryRatesIn(categories=["product.generic"] * (MAX_ROWS + 1))
