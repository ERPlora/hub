"""What erasing a customer's personal data (CART_CHECKOUT-F14) refuses: anything but an exact email."""

import pytest
from pydantic import ValidationError

from apps.cart_checkout.schemas.personal_data import CustomerEraseIn

from .schema_checks import messages


def test_a_customer_to_erase_is_named_by_an_exact_email():
    assert CustomerEraseIn(email=" Ana@Example.com ").email == "Ana@Example.com"
    for wrong in ("", "ana"):
        with pytest.raises(ValidationError) as caught:
            CustomerEraseIn(email=wrong)
        assert set(messages(caught.value)) == {"email"}
