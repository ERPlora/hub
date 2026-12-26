"""The catalog of the website tells a visitor what the till charges (WEBSITE-F05, WEBSITE-F10): in a business whose
prices do not carry VAT (Sales › Settings, «Prices include VAT» off) each price comes with its VAT, on the published
page and in the editor's preview alike; with prices that carry it, as every business starts, it is the item's own."""

import pytest

from apps.combo.tests.conftest import tax_category
from apps.website.queries.catalog import read_catalog
from apps.website.schemas import CatalogSection
from apps.website.tests.conftest import HUB_DB, ctx_for, full_content
from apps.website.tests.test_catalog_items import visitor
from apps.website.tests.test_services import run

pytestmark = HUB_DB


@pytest.fixture
def without_vat():
    run("sale.settings.update", {"default_tax_included": False}, ctx_for("hub_owner"))


@pytest.fixture
def catalog(db):
    """A cut of 20,00 € and a manicure of 15,00 € an hour, a water of 1,50 € and a tray of prawns of 32,00 € a kilo,
    each at the general VAT of its kind (21 %)."""
    from apps.inventory.models import Product
    from apps.service.models.catalog import Service

    for_services, for_goods = tax_category("service.generic"), tax_category("product.generic")
    Service.objects.create(name="Cut", price=2000, duration_minutes=30, tax_category=for_services)
    Service.objects.create(
        name="Manicure", price=1500, pricing_type="hourly", duration_minutes=60, tax_category=for_services
    )
    Product.objects.create(name="Water", sku="AGUA", price=150, tax_category=for_goods)
    Product.objects.create(name="Prawns", sku="GAMB", price=3200, pricing_unit="kg", tax_category=for_goods)


def publish(source: str) -> None:
    content = full_content()
    content["catalog"] = {**content["catalog"], "source": source}
    run("website.site.save", {"template": "classic", "theme": {}, "content": content})
    run("website.site.publish")


def shown() -> dict[str, tuple[int | None, str]]:
    out = run("website.public.catalog", ctx=visitor())
    return {item.name: (item.price, item.price_label) for group in out.groups for item in group.items}


def test_without_vat_in_the_prices_the_page_shows_each_service_with_its_vat(without_vat, catalog):
    publish("service")
    assert shown() == {"Cut": (2420, "€24.20"), "Manicure": (1815, "€18.15 / hour")}


def test_without_vat_in_the_prices_the_page_shows_each_product_with_its_vat(without_vat, catalog):
    # 1,50 € + 21 % is 1,815 €: half a cent up, as the till charges it.
    publish("inventory")
    assert shown() == {"Water": (182, "€1.82"), "Prawns": (3872, "€38.72 / kg")}


@pytest.mark.parametrize(("source", "prices"), [("service", [2420, 1815]), ("inventory", [3872, 182])])
def test_the_editor_s_preview_shows_the_price_the_page_shows(without_vat, catalog, source, prices):
    snapshot = read_catalog(ctx_for("hub_admin"), CatalogSection(source=source))
    assert [item["price"] for group in snapshot["groups"] for item in group["items"]] == prices


def test_prices_that_carry_vat_are_shown_as_they_are(catalog):
    publish("service")
    assert shown() == {"Cut": (2000, "€20.00"), "Manicure": (1500, "€15.00 / hour")}
