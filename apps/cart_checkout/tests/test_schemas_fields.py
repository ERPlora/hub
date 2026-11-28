"""What every input of the cart_checkout app shares: a page of at most a hundred rows and no field it does not declare,
money in whole minor units that the assistant reads as money, an email shaped as one, free fields with a cap, and the
way the assistant's card names a cart, a line and an order."""

import pytest
from pydantic import TypeAdapter, ValidationError

from apps.cart_checkout.schemas.fields import (
    A_CART,
    A_LINE,
    AN_ORDER,
    EMAIL_INVALID,
    FREE_VALUE_MAX_LENGTH,
    MAX_AMOUNT,
    MAX_FREE_FIELDS,
    Email,
    FreeFields,
    Money,
    PageIn,
)

from .schema_checks import messages


def test_a_page_has_at_most_a_hundred_rows_and_refuses_a_field_it_does_not_declare():
    assert (PageIn().limit, PageIn().offset) == (50, 0)
    assert PageIn(limit=100).limit == 100
    for wrong in ({"limit": 0}, {"limit": 101}, {"offset": -1}, {"colour": "red"}):
        with pytest.raises(ValidationError) as caught:
            PageIn(**wrong)
        assert set(messages(caught.value)) == set(wrong)


def test_money_is_whole_minor_units_never_negative_and_marked_as_money():
    money = TypeAdapter(Money)
    assert money.validate_python(MAX_AMOUNT) == MAX_AMOUNT
    for wrong in (-1, MAX_AMOUNT + 1, 12.5):
        with pytest.raises(ValidationError):
            money.validate_python(wrong)
    assert money.json_schema()["money"] is True


def test_an_email_may_be_empty_but_otherwise_is_shaped_as_one():
    email = TypeAdapter(Email)
    assert email.validate_python("  ") == ""
    assert email.validate_python(" ana@example.com ") == "ana@example.com"
    with pytest.raises(ValidationError) as caught:
        email.validate_python("ana")
    assert messages(caught.value) == {"": str(EMAIL_INVALID)}


def test_free_fields_are_at_most_twenty_short_texts():
    free = TypeAdapter(FreeFields)
    full = {str(n): "x" * FREE_VALUE_MAX_LENGTH for n in range(MAX_FREE_FIELDS)}
    assert free.validate_python(full) == full
    for wrong in ({**full, "one more": "x"}, {"size": "x" * (FREE_VALUE_MAX_LENGTH + 1)}, {"size": {"nested": "no"}}):
        with pytest.raises(ValidationError):
            free.validate_python(wrong)


def test_the_assistant_names_a_cart_by_its_session_code_a_line_by_its_product_and_an_order_by_its_number():
    assert A_CART["refers"] == {"read": "cart_checkout.cart.get", "by": "cart_id", "name": ["session_token"]}
    assert A_LINE["refers"] == {"read": "cart_checkout.item.get", "by": "item_id", "name": ["product_name"]}
    assert AN_ORDER["refers"] == {"read": "cart_checkout.order.get", "by": "order_id", "name": ["order_number"]}
