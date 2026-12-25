"""A service's price on the public booking page goes with how it is priced, and both hide together."""

import pytest
from live.assistant.screen_names import screen_names
from live.operations import get

from apps.online_booking.service_price import ServicePriceOut, shown_price
from apps.service.models.catalog import Service


def _as_it_is(amount, category):
    return amount


@pytest.mark.parametrize("pricing_type", ["fixed", "hourly", "from", "variable", "free"])
def test_a_shown_price_says_how_it_is_priced(pricing_type):
    service = Service(price=6500, pricing_type=pricing_type)
    assert shown_price(service, True, _as_it_is) == {"price": 6500, "pricing_type": pricing_type}


def test_a_shown_price_is_what_the_customer_pays_for_it():
    service = Service(price=6000, pricing_type="from")
    asked = []

    def priced(amount, category):
        asked.append((amount, category))
        return 7260

    assert shown_price(service, True, priced) == {"price": 7260, "pricing_type": "from"}
    assert asked == [(6000, None)]


def test_a_business_that_hides_its_prices_hides_how_they_are_priced_too():
    service = Service(price=0, pricing_type="free")
    assert shown_price(service, False, _as_it_is) == {"price": None, "pricing_type": None}


def test_the_price_is_money_and_its_pricing_one_of_the_services():
    schema = ServicePriceOut.model_json_schema()
    assert schema["properties"]["price"]["money"] is True
    pricing = schema["properties"]["pricing_type"]["anyOf"][0]
    assert pricing["enum"] == ["fixed", "hourly", "from", "variable", "free"]


def test_the_assistant_names_each_pricing_as_the_services_screens_do():
    answer = {"rows": [{"pricing_type": "from"}, {"pricing_type": "hourly"}]}
    names = screen_names(get("online_booking.public.services"), answer, "es")
    assert names["rows.pricing_type"] == {"from": "Desde", "hourly": "Por hora"}
