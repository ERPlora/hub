"""A service's price on the public booking page goes with how it is priced, and both hide together."""

import pytest
from live.assistant.screen_names import screen_names
from live.operations import get

from apps.appointment.models.appointments import AppointmentService
from apps.online_booking.service_price import ServicePriceOut, booked_line, shown_terms
from apps.service.models.catalog import Assignment, Service
from apps.service.models.settings import ServiceSettings
from apps.staff.models import Member

from .conftest import HUB_DB


CARD = {"price": 6500, "duration_minutes": 60}


def person(name: str = "Ana López", price: int | None = None, minutes: int | None = None):
    """Who does the service, with a price and a length of their own when given."""
    first, _, last = name.partition(" ")
    own = Assignment(custom_price=price, custom_duration=minutes) if price is not None or minutes else None
    return Member(first_name=first, last_name=last), own


def as_it_is(amount: int, category_key: str | None) -> int:
    return amount


def shown(service: Service, people=(), priced=as_it_is, **settings) -> dict:
    return shown_terms(service, list(people), ServiceSettings(**settings), priced)


def told(terms: dict) -> tuple:
    return terms["price"], terms["pricing_type"], terms["duration_minutes"]


@pytest.mark.parametrize("pricing_type", ["fixed", "hourly", "from", "variable"])
def test_a_shown_price_says_how_it_is_priced(pricing_type):
    assert told(shown(Service(**CARD, pricing_type=pricing_type))) == (6500, pricing_type, 60)


def test_a_free_service_is_shown_at_what_it_is_booked_whatever_its_card_keeps():
    terms = shown(Service(**CARD, pricing_type="free"), [person(price=8000)])
    assert told(terms) == (0, "free", 60)
    assert told(terms["professionals"][0]) == (0, "free", 60)


def test_each_professional_is_shown_with_the_price_and_the_length_of_their_own():
    terms = shown(Service(**CARD), [person("Ana López"), person("Leo Gil", price=8000, minutes=90)])
    assert [(who["name"], *told(who)) for who in terms["professionals"]] == [
        ("Ana López", 6500, "fixed", 60),
        ("Leo Gil", 8000, "fixed", 90),
    ]


def test_with_no_preference_different_prices_are_told_from_the_lowest():
    assert told(shown(Service(**CARD), [person(), person(price=8000)])) == (6500, "from", 60)
    assert told(shown(Service(**CARD), [person(), person(price=4000)])) == (4000, "from", 60)


def test_with_no_preference_a_price_everybody_shares_is_the_one_told():
    people = [person(price=8000, minutes=90), person(price=8000, minutes=90)]
    assert told(shown(Service(**CARD, pricing_type="hourly"), people)) == (8000, "hourly", 90)


def test_every_shown_price_is_what_the_customer_pays_for_it():
    terms = shown(Service(**CARD), [person(), person(price=8000)], priced=lambda amount, category: amount + 1000)
    assert told(terms) == (7500, "from", 60)
    assert [who["price"] for who in terms["professionals"]] == [7500, 9000]


def test_a_business_that_hides_its_prices_or_lengths_hides_each_professionals_too():
    terms = shown(Service(**CARD), [person(price=8000, minutes=90)], show_prices=False, show_duration=False)
    assert told(terms) == told(terms["professionals"][0]) == (None, None, None)


@HUB_DB
def test_a_booked_service_is_told_at_its_booked_price():
    line = AppointmentService(name="Cut", price=8000, service=Service(**CARD))
    assert booked_line(line, show_prices=True, priced=as_it_is) == {"name": "Cut", "price": 8000, "pricing_type": "fixed"}
    assert booked_line(line, show_prices=False, priced=as_it_is) == {"name": "Cut", "price": None, "pricing_type": None}


@HUB_DB
def test_a_service_made_free_after_the_booking_still_tells_what_the_booking_is_charged():
    line = AppointmentService(name="Cut", price=8000, service=Service(**CARD, pricing_type="free"))
    assert booked_line(line, show_prices=True, priced=as_it_is) == {"name": "Cut", "price": 8000, "pricing_type": "fixed"}


def test_the_price_is_money_and_its_pricing_one_of_the_services():
    schema = ServicePriceOut.model_json_schema()
    assert schema["properties"]["price"]["money"] is True
    pricing = schema["properties"]["pricing_type"]["anyOf"][0]
    assert pricing["enum"] == ["fixed", "hourly", "from", "variable", "free"]


def test_the_assistant_names_each_pricing_as_the_services_screens_do():
    answer = {"rows": [{"pricing_type": "from"}, {"pricing_type": "hourly"}]}
    names = screen_names(get("online_booking.public.services"), answer, "es")
    assert names["rows.pricing_type"] == {"from": "Desde", "hourly": "Por hora"}
