"""The address of a card as a document writes it."""

import pytest

from apps.customer.addresses import address_line
from apps.customer.models import Customer


@pytest.mark.parametrize(
    ("fields", "line"),
    [
        ({"address": "Calle Mar 2", "postal_code": "15001", "city": "A Coruña"}, "Calle Mar 2, 15001 A Coruña"),
        ({"address": "Calle Mar 2", "city": " "}, "Calle Mar 2"),
        ({"postal_code": "15001"}, "15001"),
        ({}, ""),
    ],
)
def test_the_address_of_a_card_is_one_line_of_what_it_has(fields, line):
    assert address_line(Customer(name="Ana García", **fields)) == line
