"""What a customer is told of the menus (``combo.combo.for_customer``): the price they pay, and nothing of the till's."""

import pytest
from pydantic import ValidationError

from apps.combo.schemas.customer import CustomerChoiceOut, CustomerComboOut, ForCustomerIn


def test_it_reads_a_page_of_at_most_fifty_menus():
    assert ForCustomerIn().limit == 50
    with pytest.raises(ValidationError):
        ForCustomerIn(limit=51)


def test_a_menu_carries_one_price_and_no_tax_figure_of_the_till():
    assert set(CustomerComboOut.model_fields) == {"id", "name", "price", "image_url", "groups"}


def test_a_choice_carries_its_supplement_and_the_category_its_options_are_billed_at():
    assert {"price_delta", "tax_category_key"} <= set(CustomerChoiceOut.model_fields)
    assert {"price", "stock", "sold_out"}.isdisjoint(CustomerChoiceOut.model_fields)


def test_the_amounts_are_marked_as_money():
    for schema, field in ((CustomerComboOut, "price"), (CustomerChoiceOut, "price_delta")):
        assert schema.model_json_schema()["properties"][field]["money"] is True
