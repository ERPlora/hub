"""A service of the website's catalog costs and lasts what the booking page tells for it with no professional chosen
(WEBSITE-F05, ONLINE_BOOKING-F01): those of whoever does it, or «From» the lowest when they do not all charge the same,
and the service's own length when they do not all take the same."""

import pytest

from apps.online_booking.tests.conftest import assign, make_member
from apps.service.models.catalog import Service
from apps.website.tests.test_catalog_items import visitor
from apps.website.tests.test_prices_with_vat import publish
from apps.website.tests.test_services import run
from apps.website.tests.conftest import HUB_DB, source_off

pytestmark = HUB_DB


@pytest.fixture
def salon(db):
    """Ana does a men's cut alone, at 35,00 € and 75 minutes; Leo does the review alone, at 80,00 €; both do a women's
    cut, Ana at 50,00 € and Leo at its own price; nobody is assigned to the beard."""
    ana, leo = make_member("Ana", is_bookable=True), make_member("Leo", is_bookable=True)
    men = Service.objects.create(name="Cut (men)", price=2000, duration_minutes=30)
    review = Service.objects.create(name="Review", price=4550, duration_minutes=60)
    women = Service.objects.create(name="Cut (women)", price=4550, duration_minutes=45)
    Service.objects.create(name="Beard", price=1200, duration_minutes=15)
    assign(men, ana, custom_price=3500, custom_duration=75)
    assign(review, leo, custom_price=8000)
    assign(women, ana, custom_price=5000)
    assign(women, leo)


def shown() -> dict[str, tuple[int | None, str, int | None]]:
    out = run("website.public.catalog", ctx=visitor())
    return {item.name: (item.price, item.price_label, item.minutes) for group in out.groups for item in group.items}


def test_each_service_costs_and_lasts_what_the_booking_page_tells_with_no_professional_chosen(salon):
    publish("service")
    assert shown() == {
        "Beard": (1200, "€12.00", 15),
        "Cut (men)": (3500, "€35.00", 75),
        "Cut (women)": (4550, "From €45.50", 45),
        "Review": (8000, "€80.00", 60),
    }


def test_without_appointments_each_service_is_shown_as_its_record_keeps_it(salon, monkeypatch):
    source_off(monkeypatch, "appointment")
    publish("service")
    assert shown()["Cut (men)"] == (2000, "€20.00", 30)
