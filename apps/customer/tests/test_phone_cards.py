"""The card a phone and a name point at, for the apps that take both from somebody who is not signed in or that the
staff type (a booking's guest, who orders ahead for pickup): among the live cards with that phone, the one with that
name, case and accents aside; else the first by name; none when no card has the phone. Whoever asks needs no right in
Customers: the card is looked up for what they are doing."""

from live.operations import get

from apps.customer.phone_cards import card_with_phone

from .conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

PHONE = "600 111 222"


def card(name: str, phone: str = PHONE):
    data = get("customer.customer.create").input.model_validate({"name": name, "phone": phone})
    return run("customer.customer.create", data)


def nobody():
    """A context with no right in Customers."""
    return ctx_for(permissions=set())


def test_among_several_with_the_phone_it_is_the_one_with_the_name_case_and_accents_aside():
    card("Alba")
    ana = card("Ana García")
    assert card_with_phone(nobody(), PHONE, " ana garcia ").id == ana.id
    assert card_with_phone(nobody(), "+34600111222", "ANA GARCÍA").id == ana.id


def test_with_no_card_of_that_name_it_is_the_first_by_name():
    alba = card("Alba")
    card("Luis")
    assert card_with_phone(nobody(), PHONE, "Marta").id == alba.id
    assert card_with_phone(nobody(), PHONE, "").id == alba.id


def test_no_card_with_the_phone_is_none():
    card("Alba", "600 333 444")
    assert card_with_phone(nobody(), PHONE, "Alba") is None
