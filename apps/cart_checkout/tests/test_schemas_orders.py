"""What an order's inputs refuse before an operation touches the database: an email shaped as one, addresses as free
fields and a mandatory reason to fail an order (the cases of the old module's JSON schemas and handler, in Rust)."""

import pytest
from pydantic import ValidationError

from apps.cart_checkout.schemas.fields import EMAIL_INVALID, REASON_REQUIRED, SAY_WHICH_ORDER
from apps.cart_checkout.schemas.orders import CheckoutIn, FailIn, OrderListIn, OrderRefIn

from .schema_checks import messages


def test_an_order_email_is_optional_but_must_be_an_email():
    data = CheckoutIn(session_token="s")
    assert data.customer_email is None
    assert (data.shipping_address, data.billing_address) == ({}, None)
    assert CheckoutIn(session_token="s", customer_email="ana@example.com").customer_email == "ana@example.com"
    with pytest.raises(ValidationError) as caught:
        CheckoutIn(session_token="s", customer_email="a@")
    assert messages(caught.value) == {"customer_email": str(EMAIL_INVALID)}


def test_an_address_is_a_set_of_free_fields():
    data = CheckoutIn(
        session_token="s",
        shipping_address={"line1": "Calle Mayor 1", "city": "Madrid"},
    )
    assert data.shipping_address == {"line1": "Calle Mayor 1", "city": "Madrid"}
    with pytest.raises(ValidationError):
        CheckoutIn(session_token="s", shipping_address={"line1": {"nested": "no"}})


def test_an_order_is_named_by_its_id_or_its_number_in_capitals():
    assert OrderRefIn(order_number=" os-20261014-0003 ").order_number == "OS-20261014-0003"
    with pytest.raises(ValidationError) as caught:
        OrderRefIn()
    assert messages(caught.value) == {"": str(SAY_WHICH_ORDER)}


def test_failing_an_order_needs_its_reason():
    assert FailIn(order_number="OS-1", reason=" card declined ").reason == "card declined"
    with pytest.raises(ValidationError) as caught:
        FailIn(order_number="OS-1", reason="   ")
    assert messages(caught.value) == {"reason": str(REASON_REQUIRED)}
    with pytest.raises(ValidationError):
        FailIn(order_number="OS-1", reason="x" * 501)


def test_the_order_list_pages_up_to_100_newest_first():
    params = OrderListIn()
    assert (params.limit, params.offset, params.sort) == (50, 0, "-created_at")
    with pytest.raises(ValidationError):
        OrderListIn(limit=0)
