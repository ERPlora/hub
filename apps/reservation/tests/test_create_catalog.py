"""What the catalogue the assistant of the browser reads says of taking a reservation (RESERVATION-F06): that the book
asks for a phone by default, so the assistant asks for it before the card instead of after a refusal."""

import pytest

from base.operations_catalog import write_catalog
from base.operations_told import Catalog

CREATE = "reservation.reservation.create"
CREATE_TOLD = (
    "Take a reservation: the guest (a customer card, or a name and phone), the day, the time and how many come; "
    "optionally the table, how long it is kept, the source and notes. Every reservation needs the guest's phone unless "
    "the restaurant turned that off (require_phone of reservation.settings.get), and an email only when it turned that "
    "on (require_email); those of the chosen customer card count. When neither the request nor the card gives one that "
    "is needed, ask the guest's before offering the booking: without it the booking is refused."
)
PHONE_TOLD = (
    "The guest's phone as typed; with no customer chosen, the live card with this number is used, or one is created "
    "with the guest's name. Alone, it names the guest by that card; with none, ask the guest's name (a guest booking "
    "herself online or by WhatsApp is booked under her phone). Needed unless the restaurant turned it off, when no "
    "customer card with a phone is chosen: ask for it."
)


@pytest.fixture(scope="module")
def told(tmp_path_factory) -> dict:
    folder = tmp_path_factory.mktemp("catalogue") / "operations"
    write_catalog(folder)
    return Catalog(folder).describe("reservation", [CREATE])["operations"][CREATE]


def test_taking_a_reservation_says_the_phone_the_book_needs_by_default_is_asked_before_the_card(told):
    # The description keeps the lines its docstring wraps into.
    assert " ".join(told["description"].split()) == CREATE_TOLD


def test_the_guest_phone_says_it_is_needed_unless_the_restaurant_turned_it_off(told):
    assert told["input"]["properties"]["guest_phone"]["description"] == PHONE_TOLD
