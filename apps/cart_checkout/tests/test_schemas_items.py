"""What a cart line's inputs refuse before an operation touches the database: a quantity above 0, at most a million and
with up to three decimals, and a price in whole minor units that is never negative (the cases of the old module's JSON
schemas and handler, in Rust)."""

import uuid
from decimal import Decimal

import pytest
from pydantic import ValidationError

from apps.cart_checkout.schemas.fields import MAX_AMOUNT, MAX_QUANTITY, QUANTITY_NOT_POSITIVE, SAY_WHICH_CART
from apps.cart_checkout.schemas.items import ItemAddIn, ItemListIn, ItemUpdateIn

from .schema_checks import messages


def add_in(**fields) -> ItemAddIn:
    data = {
        "session_token": "sess_1",
        "product_ref": "p-1",
        "product_name": "Champú",
        "quantity": "2",
        "unit_price": 1250,
    } | fields
    return ItemAddIn(**data)


def test_a_line_takes_a_quantity_with_three_decimals_and_a_price_in_minor_units():
    data = add_in(quantity="0.5", unit_price=1200, variant_attributes={"size": "M"})
    assert (data.quantity, data.unit_price) == (Decimal("0.5"), 1200)
    assert data.variant_attributes == {"size": "M"}
    assert data.sku == ""


@pytest.mark.parametrize("quantity", ["0", "-1"])
def test_a_line_quantity_must_be_above_zero(quantity):
    with pytest.raises(ValidationError) as caught:
        add_in(quantity=quantity)
    assert messages(caught.value) == {"quantity": str(QUANTITY_NOT_POSITIVE)}


def test_a_quantity_with_more_than_three_decimals_is_refused():
    with pytest.raises(ValidationError) as caught:
        add_in(quantity="0.0005")
    assert set(messages(caught.value)) == {"quantity"}


@pytest.mark.parametrize("price", [-1, MAX_AMOUNT + 1, 12.5])
def test_a_price_is_whole_minor_units_never_negative(price):
    with pytest.raises(ValidationError) as caught:
        add_in(unit_price=price)
    assert set(messages(caught.value)) == {"unit_price"}


@pytest.mark.parametrize("field", ["product_ref", "product_name"])
def test_a_line_names_its_product(field):
    with pytest.raises(ValidationError) as caught:
        add_in(**{field: "  "})
    assert set(messages(caught.value)) == {field}


def test_a_new_quantity_of_zero_removes_the_line_and_a_negative_one_is_refused():
    assert ItemUpdateIn(item_id=uuid.uuid7(), quantity="0").quantity == Decimal("0")
    with pytest.raises(ValidationError):
        ItemUpdateIn(item_id=uuid.uuid7(), quantity="-1")


def test_the_lines_are_listed_by_their_cart():
    assert ItemListIn(session_token="s").sort == "created_at"
    with pytest.raises(ValidationError) as caught:
        ItemListIn()
    assert messages(caught.value) == {"": str(SAY_WHICH_CART)}


@pytest.mark.parametrize("quantity", [str(MAX_QUANTITY + 1), "1000000000000"])
def test_a_quantity_above_the_cap_is_refused_before_any_sum(quantity):
    # Review (BAJO): an unbounded quantity times a price overflowed the database's bigint (a 500).
    with pytest.raises(ValidationError) as caught:
        add_in(quantity=quantity)
    assert set(messages(caught.value)) == {"quantity"}
    with pytest.raises(ValidationError):
        ItemUpdateIn(item_id=uuid.uuid7(), quantity=quantity)


def test_the_cap_itself_is_a_quantity():
    assert add_in(quantity=str(MAX_QUANTITY)).quantity == Decimal(MAX_QUANTITY)
