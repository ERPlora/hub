"""What a cart's inputs refuse before an operation touches the database: a session code of 1 to 128 characters, an
email shaped as one, a real ISO 4217 currency and an expiry in the future (the cases of the old module's JSON schemas
and handler, in Rust)."""

import datetime as dt
import uuid

import pytest
from pydantic import ValidationError

from apps.cart_checkout.schemas.carts import AbandonIn, CartIn, CartListIn, CartRefIn
from apps.cart_checkout.schemas.fields import CURRENCY_UNKNOWN, EMAIL_INVALID, EXPIRY_PASSED, SAY_WHICH_CART

from .conftest import NOW
from .schema_checks import messages


def test_a_cart_needs_only_its_session_code(clock):
    data = CartIn(session_token="  sess_a1b2c3  ")
    assert data.session_token == "sess_a1b2c3"
    assert (data.customer_email, data.customer_name) == ("", "")
    assert (data.currency, data.expires_at) == (None, None)


@pytest.mark.parametrize("token", ["", "   ", "x" * 129])
def test_a_session_code_is_1_to_128_characters(token, clock):
    with pytest.raises(ValidationError) as caught:
        CartIn(session_token=token)
    assert set(messages(caught.value)) == {"session_token"}


def test_a_cart_email_must_be_an_email_when_given(clock):
    assert CartIn(session_token="s", customer_email=" Ana@Example.com ").customer_email == "Ana@Example.com"
    with pytest.raises(ValidationError) as caught:
        CartIn(session_token="s", customer_email="ana")
    assert messages(caught.value) == {"customer_email": str(EMAIL_INVALID)}


def test_the_currency_is_a_real_code_uppercased_and_empty_means_the_business_one(clock):
    assert CartIn(session_token="s", currency="jpy").currency == "JPY"
    assert CartIn(session_token="s", currency=None).currency is None
    assert CartIn(session_token="s", currency="  ").currency is None
    with pytest.raises(ValidationError) as caught:
        CartIn(session_token="s", currency="XYZ")
    assert messages(caught.value) == {"currency": str(CURRENCY_UNKNOWN)}


def test_the_expiry_must_be_in_the_future_and_a_bare_time_is_the_business_one(clock):
    later = CartIn(session_token="s", expires_at="2026-10-15T10:00:00")
    # Without an offset, the time is Madrid's (UTC+2 in October).
    assert later.expires_at == dt.datetime(2026, 10, 15, 8, 0, tzinfo=dt.UTC)
    with pytest.raises(ValidationError) as caught:
        CartIn(session_token="s", expires_at=(NOW - dt.timedelta(minutes=1)).isoformat())
    assert messages(caught.value) == {"expires_at": str(EXPIRY_PASSED)}


def test_a_cart_input_refuses_a_field_it_does_not_declare(clock):
    with pytest.raises(ValidationError):
        CartIn(session_token="s", hub_id="h1")


def test_a_cart_is_named_by_its_id_its_session_code_or_its_customer():
    assert CartRefIn(cart_id=uuid.uuid7()).session_token is None
    assert CartRefIn(session_token=" sess_1 ").session_token == "sess_1"
    assert CartRefIn(customer="ana@example.com").customer == "ana@example.com"
    with pytest.raises(ValidationError) as caught:
        CartRefIn()
    assert messages(caught.value) == {"": str(SAY_WHICH_CART)}


def test_an_abandonment_reason_is_optional_and_at_most_500_characters():
    assert AbandonIn(session_token="s").reason == ""
    assert AbandonIn(session_token="s", reason="  gone  ").reason == "gone"
    with pytest.raises(ValidationError):
        AbandonIn(session_token="s", reason="x" * 501)


def test_the_cart_list_pages_up_to_100_newest_first():
    params = CartListIn()
    assert (params.limit, params.offset, params.sort) == (50, 0, "-created_at")
    with pytest.raises(ValidationError):
        CartListIn(limit=101)
    with pytest.raises(ValidationError):
        CartListIn(colour="red")
    with pytest.raises(ValidationError):
        CartListIn(sort="-hub_id")
