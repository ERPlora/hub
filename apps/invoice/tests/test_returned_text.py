"""The text of what a refund gives back on its rectifying invoice (INVOICE-F10): the line keeps it with each quantity
as a number is stored, and its document writes each quantity as the page's language does."""

from decimal import Decimal

import pytest

from apps.invoice.returned_text import printed_returned_text, returned_text
from base.business import COUNT_UNIT


@pytest.mark.parametrize(
    ("quantity", "unit", "text"),
    [
        (Decimal("0.250"), "kg", "0.25 kg × Prawns"),
        (Decimal("2.000"), COUNT_UNIT, "2 × Prawns"),
        (Decimal("10.000"), COUNT_UNIT, "10 × Prawns"),
    ],
)
def test_the_line_keeps_the_quantity_without_the_zeros_of_its_decimals_and_its_unit_unless_it_counts_units(
    quantity, unit, text
):
    assert returned_text(quantity, unit, "Prawns") == text


@pytest.mark.parametrize(
    ("language", "printed"),
    [
        ("es", "0,25 kg × Prawns, 2 × Shampoo, 1,5 × Wax"),
        ("en", "0.25 kg × Prawns, 2 × Shampoo, 1.5 × Wax"),
    ],
)
def test_the_document_writes_each_quantity_as_its_language_does(language, printed):
    assert printed_returned_text("0.25 kg × Prawns, 2 × Shampoo, 1.5 × Wax", language) == printed


def test_a_number_inside_a_name_is_left_as_the_business_wrote_it():
    assert printed_returned_text("1 × Board 2.5 × 1.2 m, 0.5 kg × Prawns, boiled", "es") == (
        "1 × Board 2.5 × 1.2 m, 0,5 kg × Prawns, boiled"
    )


def test_the_reason_of_a_refund_of_money_only_is_left_as_written():
    assert printed_returned_text("Late by 2.5 hours", "es") == "Late by 2.5 hours"


@pytest.mark.parametrize("text", ["9" * 30 + " × Board", "1234567890123 × Board", "1.2345 kg × Board"])
def test_a_number_no_quantity_can_be_is_left_as_written(text):
    assert printed_returned_text(text, "es") == text
