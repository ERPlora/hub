"""Which of the cards that share a name, phone and email is the same customer, by the tax ID."""

import pytest

from apps.customer.same_card import same_card

ANA, LUIS, UNKNOWN = ("ana", "00000001R"), ("luis", "00000002W"), ("unknown", "")


@pytest.mark.parametrize(
    ("alike", "tax_id", "found"),
    [
        ([], "00000001R", None),
        ([ANA, LUIS], "00000002W", "luis"),
        ([ANA, LUIS], "00000002-w", "luis"),
        ([ANA, LUIS], "00000003A", None),
        ([UNKNOWN, ANA], "00000001R", "ana"),
        ([UNKNOWN, ANA], "00000003A", "unknown"),
        ([ANA, UNKNOWN], "", "unknown"),
        ([ANA, LUIS], "", "ana"),
    ],
)
def test_two_different_tax_ids_are_two_customers_and_a_missing_one_tells_nobody_apart(alike, tax_id, found):
    assert same_card(alike, tax_id) == found
