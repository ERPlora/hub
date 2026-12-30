"""What the automatic answers read of the business (WHATSAPP_INBOX-F43): what it already shows its customers, from the
apps it has on, and nothing else."""


import pytest

from apps.inventory.models import Category, Product, ProductCategory
from apps.service.models.catalog import Service
from apps.whatsapp_inbox import clock
from apps.whatsapp_inbox.queries import public_info
from apps.whatsapp_inbox.tests.conftest import HUB_DB, NOW, run, system
from apps.website.tests.conftest import full_content
from base import public_catalog

pytestmark = HUB_DB


@pytest.fixture(autouse=True)
def today(monkeypatch):
    monkeypatch.setattr(clock, "now", lambda: NOW)  # a Thursday


@pytest.fixture
def menu(db):
    tapas = Category.objects.create(name="Tapas", slug="tapas", order=0)
    toast = Product.objects.create(
        name="Tostada", sku="TOST", price=350, description="Pan de pueblo\ncon tomate.", allergens=["gluten"]
    )
    ProductCategory.objects.create(product=toast, category=tapas)
    Product.objects.create(name="Comida del personal", sku="STAFF", price=500, show_on_website=False)


def publish(**sections) -> None:
    run("website.site.save", {"template": "classic", "theme": {}, "content": full_content(**sections)})
    run("website.site.publish")


def info():
    return run("whatsapp_inbox.public_info.get")


def week(**hours) -> None:
    """The usual week, saved by the business: lunch and dinner every day but Monday."""
    spans = [{"open_time": "13:00", "close_time": "16:00"}, {"open_time": "20:00", "close_time": "23:30"}]
    days = [{"weekday": 0, "is_closed": True}, *({"weekday": day, "intervals": spans} for day in range(1, 7))]
    run("schedule.week.set_days", {"days": days})


def test_it_tells_the_contact_and_the_address_of_the_published_website():
    publish()

    told = info().about.splitlines()

    assert {
        "Address: Gran Vía 1, 28013 Madrid",
        "Map: https://maps.google.com/?q=Gran+Via+1",
        "Phone: +34 600 123 456",
        "Email: hola@pepe.es",
        "Instagram: https://instagram.com/pepe",
        "About: We cook **everything** at home.",
    } <= set(told)
    assert any(line.startswith("Website: https://") for line in told)
    assert not any(line.startswith("Facebook") for line in told)


def test_what_the_website_hides_or_has_not_published_is_not_told():
    publish(contact={"hidden": True, "phone": "+34 600 123 456"})
    assert "600 123 456" not in info().about

    run("website.site.unpublish")
    assert "Gran Vía" not in info().about


def test_it_tells_the_hours_of_the_next_days_with_their_holidays():
    week()
    run("schedule.special_day.create", {"date": "2026-10-20", "is_closed": True, "name": "Boda de Marta"})
    publish()

    told = info().about.splitlines()
    hours = told[told.index("Opening hours:") + 1 :]

    assert len(hours) == 14
    assert hours[0] == "- 2026-10-15 Thursday: 13:00–16:00, 20:00–23:30"
    assert "- 2026-10-19 Monday: closed" in hours
    assert "- 2026-10-20 Tuesday: closed" in hours
    assert "Marta" not in info().about


def test_a_week_nobody_confirmed_is_not_told_and_the_websites_is():
    publish()
    assert info().about.splitlines()[-3:] == ["Opening hours:", "- Monday: 09:00–14:00", "- Sunday: closed"]

    run("website.site.unpublish")
    assert "Opening hours" not in info().about


def test_the_catalog_is_the_one_its_published_website_shows(menu):
    Service.objects.create(name="Corte", price=1500, duration_minutes=30)
    publish(catalog={"source": "service"})
    assert info().catalog == "[Others]\n- Corte — €15.00. 30 min"

    publish(catalog={"source": "service", "show_prices": False})
    assert info().catalog == "[Others]\n- Corte. 30 min"

    publish(catalog={"source": "service", "hidden": True})
    assert info().catalog == ""


def test_a_published_website_that_shows_nothing_of_the_catalog_tells_nothing_of_it(menu):
    """«Nothing» is a choice of its editor: a salon that gives its prices in person does not give them here either."""
    Service.objects.create(name="Corte", price=1500, duration_minutes=30)
    publish(catalog={"source": None})
    assert info().catalog == ""


def test_without_a_published_website_the_catalog_is_what_is_on_sale_and_not_kept_off_the_website(menu):
    Service.objects.create(name="Corte", price=1500, duration_minutes=30)

    assert info().catalog.splitlines() == [
        public_info.NOT_ALL_ALLERGENS,
        "[Others]",
        "- Corte — €15.00. 30 min",
        "[Tapas]",
        "- Tostada — €3.50. Pan de pueblo con tomate. Allergens: Gluten",
    ]


def test_an_app_that_is_off_leaves_its_part_out(menu, monkeypatch):
    real = public_catalog.active_apps
    monkeypatch.setattr(public_catalog, "active_apps", lambda scope: real(scope) - {"inventory"})
    assert info().catalog == ""


def test_a_catalog_longer_than_it_can_be_told_says_so(menu, monkeypatch):
    monkeypatch.setattr(public_info, "MAX_CATALOG", 130)
    assert info().catalog.splitlines()[-1] == public_info.GOES_ON
    assert "Tostada" not in info().catalog


def test_an_interval_that_closes_as_it_opens_is_the_whole_day():
    assert public_info._spans([("00:00", "00:00")]) == "24 hours"


def test_the_platform_reads_it_as_the_automation_does(menu):
    assert "Tostada" in system("whatsapp_inbox.public_info.get").catalog
