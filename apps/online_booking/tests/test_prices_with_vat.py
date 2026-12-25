"""The price the booking page shows is what the till charges for the service (ONLINE_BOOKING-F01): in a business whose
prices do not carry VAT (Sales › Settings, «Prices include VAT» off) it comes with its VAT; with prices that carry it,
as every business starts, it is the service's own."""

import pytest

from apps.combo.tests.conftest import tax_category

from .conftest import HUB_DB, assign, booking_data, ctx_for, make_service, public, run

pytestmark = HUB_DB

GENERAL_SERVICE = "service.generic"


@pytest.fixture
def consulting(salon):
    """A consultation of 60,00 € and a session priced from 65,00 €, both at the general VAT (21 %)."""
    make_service("Consultation", price=6000, duration=60, tax_category=tax_category(GENERAL_SERVICE))
    make_service("Session", price=6500, duration=60, pricing_type="from", tax_category=tax_category(GENERAL_SERVICE))
    return salon


def prices() -> dict[str, tuple[int | None, str | None]]:
    return {row.name: (row.price, row.pricing_type) for row in public("services").rows}


def test_without_vat_in_the_prices_the_page_shows_each_price_with_its_vat(consulting):
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))
    shown = prices()
    assert (shown["Consultation"], shown["Session"]) == ((7260, "fixed"), (7865, "from"))


def test_prices_that_carry_vat_are_shown_as_they_are(consulting):
    shown = prices()
    assert (shown["Consultation"], shown["Session"]) == ((6000, "fixed"), (6500, "from"))


def test_a_booking_tells_the_price_with_vat_that_the_page_showed_for_that_professional(salon):
    session = make_service("Session", price=6500, duration=60, tax_category=tax_category(GENERAL_SERVICE))
    assign(session, salon.ana, custom_price=8000)
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))
    [row] = [row for row in public("services").rows if row.id == session.id]
    assert [who.price for who in row.professionals] == [9680]
    booked = public("book", booking_data(salon, service_ids=[str(session.id)], staff_id=str(salon.ana.id)))
    link = public("booking", {"token": booked.token})
    cancelled = public("cancel", {"token": booked.token})
    assert [answer.services[0].price for answer in (booked, link, cancelled)] == [9680] * 3
