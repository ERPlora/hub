"""What the catalogue the assistant of the browser reads says of taking a reservation (RESERVATION-F06): that the book
asks for a phone by default, so the assistant asks for it before the card instead of after a refusal, and that a guest
named without a phone is looked for first among the customers, whose card brings the phone."""

import pytest

from base import operations_told

CREATE = "reservation.reservation.create"
CONTACT_TOLD = (
    "Every reservation needs the guest's phone unless the restaurant turned that off (require_phone of "
    "reservation.settings.get), and an email only when it turned that on (require_email); those of the customer card "
    "count. When neither the request nor the card gives one that is needed, it has to be asked for before booking: "
    "without it the booking is refused."
)
PHONE_NEEDED = ("Needed unless the restaurant turned it off", "without it the booking is refused")
LOOKED_FOR_FIRST = (
    "A guest named without a phone is first looked up in customer, by the name said, before their phone is asked for: "
    "the phone on their card counts, and only a name no card has (customer.customer_unavailable) goes in guest_name."
)
CUSTOMER_TOLD = (
    "The guest's customer card by name, phone or email, when its id is not known. A guest named without a phone is "
    "looked up here first, so the phone on their card counts."
)


@pytest.fixture(scope="module")
def told() -> dict:
    return operations_told.current().describe("reservation", [CREATE])["operations"][CREATE]


def test_taking_a_reservation_says_the_phone_the_book_needs_by_default_is_asked_before_the_card(told):
    # The description keeps the lines its docstring wraps into.
    assert CONTACT_TOLD in " ".join(told["description"].split())


def test_the_guest_phone_says_it_is_needed_unless_the_restaurant_turned_it_off(told):
    phone = told["input"]["properties"]["guest_phone"]["description"]
    assert all(said in phone for said in PHONE_NEEDED)


def test_a_guest_named_without_a_phone_is_looked_for_as_a_customer_before_the_phone_is_asked_for(told):
    assert LOOKED_FOR_FIRST in " ".join(told["description"].split())


def test_the_customer_said_is_where_a_guest_named_without_a_phone_goes_first(told):
    assert told["input"]["properties"]["customer"]["description"] == CUSTOMER_TOLD
