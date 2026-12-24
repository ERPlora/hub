"""The catalog a quote or a manual invoice takes its items from (INVOICE-F47): the products of Inventory and the services
of Services, each asked by name with the writer's own permissions, priced without tax as Sales prices them."""

from decimal import Decimal

import pytest
from django.utils import translation
from live.context import OperationContext, system_context
from live.errors import PermissionDenied
from pydantic import ValidationError

from apps.inventory.models import Product
from apps.service.models.catalog import Service
from apps.tax.models import TaxCategory
from apps.invoice.tests.conftest import A, B, HUB_DB, ctx_for, run
from base import activation
from base.tenancy.context import use_hub

pytestmark = HUB_DB

LIST = "invoice.catalog_item.search"


def catalog(ctx=None, **asked):
    return run(LIST, asked, ctx)


def rows(ctx=None, **asked) -> list[tuple]:
    return [(row.source, row.description, row.unit_price, row.tax_rate) for row in catalog(ctx, **asked).rows]


def product(name="Shampoo", sku="SHA", price=1210, tax_category_key="product.generic", **more):
    data = {"name": name, "sku": sku, "price": price, "tax_category_key": tax_category_key, **more}
    return run("inventory.product.create", data, system_context(A))


def service(name="Haircut", price=2420, tax_category_key="service.generic", **more):
    data = {"name": name, "price": price, "tax_category_key": tax_category_key, **more}
    return run("service.service.create", data, system_context(A))


def prices_with_tax(included: bool):
    run("sale.settings.update", {"default_tax_included": included})


def off(monkeypatch, *apps):
    monkeypatch.setattr(activation, "off_apps", lambda scope: frozenset(apps))


def person(*permissions) -> OperationContext:
    return OperationContext(scope=A, actor="writer", permissions=frozenset(permissions), language="en")


# The price: without tax, as Sales prices the till


def test_with_prices_that_include_the_tax_the_item_takes_the_price_without_it_at_its_category_s_rate():
    product(price=1210)
    service(price=2420)
    assert rows() == [
        ("service", "Haircut", 2000, Decimal("21.00")),
        ("product", "Shampoo", 1000, Decimal("21.00")),
    ]


def test_with_prices_without_tax_the_item_takes_the_price_as_it_is():
    prices_with_tax(False)
    product(price=1210)
    assert rows() == [("product", "Shampoo", 1210, Decimal("21.00"))]


def test_without_sales_a_price_carries_the_tax_as_at_a_till(monkeypatch):
    prices_with_tax(False)
    product(price=1210)
    off(monkeypatch, "sale")
    assert rows() == [("product", "Shampoo", 1000, Decimal("21.00"))]


def test_whoever_cannot_read_the_till_settings_still_gets_the_price_as_sales_sets_it():
    prices_with_tax(False)
    product(price=1210)
    writer = person("invoice.add_invoice", "inventory.view_product")
    assert rows(writer) == [("product", "Shampoo", 1210, Decimal("21.00"))]


def test_the_price_without_tax_is_whole_cents_and_the_item_may_end_a_cent_off_the_card():
    # 1.12 € with 21 % VAT: 0.9256 € rounds to 0.93 €, which with its VAT is 1.13 €.
    product(price=112)
    [row] = catalog().rows
    assert row.unit_price == 93
    assert round(row.unit_price * (1 + row.tax_rate / 100)) == 113


def test_an_exempt_item_keeps_its_category_and_its_whole_price():
    service("Physiotherapy", price=4000, tax_category_key="service.health")
    [row] = catalog().rows
    assert (row.unit_price, row.tax_rate, row.tax_category_key) == (4000, Decimal("0.00"), "service.health")


def test_the_rate_is_its_category_s_and_a_surcharge_beside_it_is_still_taken_out_of_the_price(equivalence_surcharge):
    product(price=12620)
    [row] = catalog().rows
    assert (row.unit_price, row.tax_rate, row.tax_category_key) == (10000, Decimal("21.00"), "product.generic")


def test_a_price_for_a_quantity_says_it_in_the_description():
    product("Saffron", "SAF", price=1210, unit="g", price_quantity="100")
    product("Ham", "HAM", price=1210, unit="kg", price_quantity="0.5")
    product("Olive oil", "OIL", price=1210, unit="l")
    product("Soap", "SOA", price=1210)
    assert [row.description for row in catalog().rows] == ["Ham (0.5 kg)", "Olive oil (1 l)", "Saffron (100 g)", "Soap"]
    spanish = ctx_for(language="es")
    assert [row.description for row in catalog(spanish).rows][0] == "Ham (0,5 kg)"


# What comes out


def test_each_row_says_where_it_comes_from_and_how_to_find_it_again():
    made = product("Shampoo", "SHA-500")
    cut = service("Haircut", sku="CUT-1")
    [haircut, shampoo] = catalog().rows
    assert (haircut.source, haircut.id, haircut.sku, haircut.tax_category_key) == (
        "service",
        cut.id,
        "CUT-1",
        "service.generic",
    )
    assert (shampoo.source, shampoo.id, shampoo.sku) == ("product", made.id, "SHA-500")


def test_only_what_is_on_sale_with_its_tax_category_comes_out_sold_out_included():
    product("Shampoo", "SHA")
    product("Conditioner", "CON", is_active=False)
    untaxed = product("Brush", "BRU")
    Product.objects.filter(pk=untaxed.id).update(tax_category=None)
    run("inventory.product.set_sold_out", {"product": "SHA", "sold_out": True}, system_context(A))
    service("Haircut")
    untaxed_service = service("Beard trim")
    Service.objects.filter(pk=untaxed_service.id).update(tax_category=None)
    archived = service("Perm")
    run("service.service.archive", {"id": str(archived.id)}, system_context(A))
    assert [row.description for row in catalog().rows] == ["Haircut", "Shampoo"]


def test_what_taxes_turned_off_does_not_come_out_until_its_category_is_fixed():
    run("tax.category.create", {"key": "product.flowers", "name": "Flowers"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": "product.flowers", "rate_pct": "10", "tax_type": "vat"})
    product("Roses", "ROS", tax_category_key="product.flowers")
    service("Bouquet design", tax_category_key="product.flowers")
    product("Shampoo", "SHA")
    assert [row.description for row in catalog().rows] == ["Bouquet design", "Roses", "Shampoo"]
    TaxCategory.objects.filter(key="product.flowers").update(is_active=False)
    assert [row.description for row in catalog().rows] == ["Shampoo"]


def test_an_item_whose_category_has_no_rule_today_comes_out_without_figures_and_says_what_is_missing():
    run("tax.category.create", {"key": "product.candles", "name": "Candles"})
    made = product("Candle", "CAN", price=1210, tax_category_key="product.candles")
    product("Shampoo", "SHA", price=1210)
    [candle, shampoo] = catalog().rows
    assert (candle.id, candle.description, candle.tax_category_key) == (made.id, "Candle", "product.candles")
    assert (candle.unit_price, candle.tax_rate) == (None, None)
    assert candle.no_tax_rule == (
        "“Candle” cannot be added yet: no tax rule applies to its tax category “Candles” here. "
        "Create its rule in Taxes › Rules."
    )
    assert (shampoo.unit_price, shampoo.tax_rate, shampoo.no_tax_rule) == (1000, Decimal("21.00"), "")


def test_in_the_canary_islands_a_service_without_its_rule_yet_is_found_by_its_name_and_says_so_in_spanish():
    service("Asesoría fiscal mensual", tax_category_key="product.generic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    with translation.override("es"):
        [found] = catalog(ctx_for(language="es"), search="asesoria fiscal").rows
    assert (found.description, found.unit_price, found.tax_rate) == ("Asesoría fiscal mensual", None, None)
    assert found.no_tax_rule == (
        "«Asesoría fiscal mensual» no se puede añadir todavía: ninguna regla fiscal se aplica aquí a su categoría fiscal "
        "«Producto — general». Crea su regla en Impuestos › Reglas."
    )


def test_items_without_a_rule_keep_their_place_in_a_cut_list():
    run("tax.category.create", {"key": "product.candles", "name": "Candles"})
    for name in ("Amber candle", "Beeswax candle"):
        product(name, name[:3].upper(), tax_category_key="product.candles")
    product("Comb", "COM")
    assert [row.description for row in catalog(limit=2).rows] == ["Amber candle", "Beeswax candle"]
    assert [row.description for row in catalog(limit=3).rows] == ["Amber candle", "Beeswax candle", "Comb"]


def test_a_search_finds_by_part_of_the_name_or_the_sku_without_case_or_accents():
    product("Café con leche", "LAT")
    product("Shampoo", "SHA-500")
    service("Haircut")
    assert [row.description for row in catalog(search="cafe").rows] == ["Café con leche"]
    assert [row.description for row in catalog(search="sha-5").rows] == ["Shampoo"]
    assert catalog(search="nothing like it").rows == []


def test_the_limit_holds_across_products_and_services_in_name_order():
    for name in ("Apple", "Cherry", "Elderberry"):
        product(name, name[:3].upper())
    for name in ("Banana cut", "Date cut"):
        service(name)
    assert [row.description for row in catalog(limit=3).rows] == ["Apple", "Banana cut", "Cherry"]


def test_a_shorter_list_is_the_start_of_a_longer_one_whatever_the_case_or_the_accents_of_the_names():
    for name in ("Zumo", "apple", "Ácido"):
        product(name, name[:3].upper())
    for name in ("banana cut", "Éclair class"):
        service(name)
    everything = [row.description for row in catalog().rows]
    assert sorted(everything) == ["Zumo", "apple", "banana cut", "Ácido", "Éclair class"]
    for limit in range(1, 6):
        assert [row.description for row in catalog(limit=limit).rows] == everything[:limit]


def test_the_limit_is_at_most_fifty():
    with pytest.raises(ValidationError):
        catalog(limit=51)


# Whose catalog: the apps on and what the writer may see


def test_the_sources_are_both_apps_when_both_are_on_even_with_nothing_found():
    assert catalog().sources == ["product", "service"]


def test_with_inventory_off_only_the_services_come_out(monkeypatch):
    product()
    service()
    off(monkeypatch, "inventory")
    answer = catalog()
    assert (answer.sources, [row.source for row in answer.rows]) == (["service"], ["service"])


def test_with_services_off_only_the_products_come_out(monkeypatch):
    product()
    service()
    off(monkeypatch, "service")
    answer = catalog()
    assert (answer.sources, [row.source for row in answer.rows]) == (["product"], ["product"])


def test_with_neither_on_there_is_no_catalog(monkeypatch):
    product()
    off(monkeypatch, "inventory", "service")
    assert (catalog().sources, catalog().rows) == ([], [])


def test_whoever_cannot_see_the_services_gets_only_the_products():
    product()
    service()
    answer = catalog(person("invoice.add_invoice", "inventory.view_product"))
    assert (answer.sources, [row.source for row in answer.rows]) == (["product"], ["product"])


def test_whoever_cannot_see_the_products_gets_only_the_services():
    product()
    service()
    answer = catalog(person("invoice.add_invoice", "service.view_service"))
    assert (answer.sources, [row.source for row in answer.rows]) == (["service"], ["service"])


def test_whoever_writes_documents_reads_it_and_nobody_else():
    product()
    assert [row.source for row in catalog(ctx_for("hub_employee")).rows] == ["product"]
    with pytest.raises(PermissionDenied):
        catalog(person("invoice.view_invoice", "inventory.view_product", "service.view_service"))


def test_each_business_reads_its_own_catalog(hub_b):
    product("Shampoo")
    with use_hub(hub_b):
        assert catalog(ctx_for(scope=B)).rows == []
        run("inventory.product.create", {"name": "Comb", "sku": "COM", "price": 500, "tax_category_key": "product.generic"}, system_context(B))
        assert [row.description for row in catalog(ctx_for(scope=B)).rows] == ["Comb"]
    assert [row.description for row in catalog().rows] == ["Shampoo"]
