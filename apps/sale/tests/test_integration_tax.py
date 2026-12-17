"""Sale and Taxes together, no mocks: every line is charged and declared with tax's own rule and
calculation (``apps.tax.queries.calculation.calculate_tax``), on the business day, in the business's country.
"""

import datetime as dt
from decimal import Decimal

import pytest
from django.apps import apps as django_apps
from django.utils import timezone, translation
from live.errors import Conflict

from apps.inventory.models import Product
from apps.sale.apps import SaleConfig
from apps.sale.models.sales import Sale
from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from apps.tax.models import TaxRule

pytestmark = HUB_DB


def charge(key, *lines, **more):
    return run(
        "sale.sale.complete",
        {
            "idempotency_key": key,
            "lines": list(lines),
            "payments": [{"method": "card"}],
            **more,
        },
    )


def test_each_factory_rate_of_spain(product):
    product("Bread", "BRD", 104, "product.super_reduced")
    product("Menu", "MNU", 1100, "restaurant.food")
    product("Physio", "PHY", 4000, "service.health")
    product("Shirt", "SHI", 2420, "product.generic")
    sale = charge(
        "tax-key-0001",
        {"product": "BRD"},
        {"product": "MNU"},
        {"product": "PHY"},
        {"product": "SHI"},
    )
    rows = [
        (line.name, line.tax_rate, line.net_amount, line.tax_amount)
        for line in sale.lines
    ]
    assert rows == [
        ("Bread", Decimal("4.00"), 100, 4),
        ("Menu", Decimal("10.00"), 1000, 100),
        # An exempt service charges no tax.
        ("Physio", Decimal("0.00"), 4000, 0),
        ("Shirt", Decimal("21.00"), 2000, 420),
    ]
    assert sale.total == 104 + 1100 + 4000 + 2420
    assert all(
        line.tax_rule_id is not None and line.tax_country_code == "ES"
        for line in sale.lines
    )


def test_the_breakdown_is_one_entry_per_fiscal_key_closed_once(product):
    # A dish and a drink at 10 % with VAT included are one key: 3.00 € closes once (2.73 + 0.27), never
    # 1.36 + 1.36 by category; an exempt service is its own key, with its cause.
    product("Tapa", "TAP", 150, "restaurant.food")
    product("Cane", "CAN", 150, "restaurant.drink")
    product("Physio", "PHY", 4000, "service.health")
    sale = charge(
        "tax-key-0002", {"product": "TAP"}, {"product": "CAN"}, {"product": "PHY"}
    )
    assert (sale.subtotal, sale.tax_total, sale.total) == (4273, 27, 4300)
    assert [
        (row.qualification, row.exempt_reason, row.regime, row.tax_type, row.rate_pct, row.base, row.tax)
        for row in sale.breakdown
    ] == [
        ("subject", "", "01", "vat", Decimal("10.00"), 273, 27),
        ("exempt", "E1", "01", "vat", Decimal("0.00"), 4000, 0),
    ]
    tapa, cane, _physio = sale.lines
    assert tapa.net_amount + cane.net_amount == 273
    assert tapa.line_total == cane.line_total == 150
    preview = run(
        "sale.checkout.preview",
        {"lines": [{"product": "TAP"}, {"product": "CAN"}]},
    )
    assert [(row.rate_pct, row.base, row.tax) for row in preview.breakdown] == [
        (Decimal("10.00"), 273, 27)
    ]


def test_the_rule_in_force_on_the_business_day_is_the_one_charged(product):
    run("tax.category.create", {"key": "product.books", "name": "Books"})
    today = timezone.localdate()
    run(
        "tax.rule.create",
        {
            "country_code": "ES",
            "tax_category_key": "product.books",
            "rate_pct": "10",
            "valid_to": str(today - dt.timedelta(days=1)),
        },
    )
    new = run(
        "tax.rule.create",
        {
            "country_code": "ES",
            "tax_category_key": "product.books",
            "rate_pct": "4",
            "valid_from": str(today),
        },
    )
    product("Novel", "NOV", 2080, "product.books")
    (line,) = charge("tax-key-0001", {"product": "NOV"}).lines
    assert (line.tax_rate, line.tax_rule_id, line.net_amount) == (
        Decimal("4.00"),
        new.id,
        2000,
    )


def test_an_equivalence_surcharge_is_a_second_rate_of_the_breakdown(product):
    root = TaxRule.objects.get(
        country_code="ES", category__key="product.generic", parent__isnull=True
    )
    run(
        "tax.rule.create",
        {
            "country_code": "ES",
            "tax_category_key": "product.generic",
            "rate_pct": "5.2",
            "parent_id": str(root.id),
            "tax_type": "surcharge",
            "component_label": "RE",
        },
    )
    product("Shirt", "SHI", 12620, "product.generic")
    sale = charge("tax-key-0001", {"product": "SHI"})
    assert (sale.subtotal, sale.tax_total, sale.total) == (10000, 2620, 12620)
    assert [(row.rate_pct, row.base, row.tax) for row in sale.breakdown] == [
        (Decimal("21.00"), 10000, 2100),
        (Decimal("5.20"), 10000, 520),
    ]


def test_prices_without_vat_get_it_from_the_same_rule(product):
    run("sale.settings.update", {"default_tax_included": False})
    product("Shirt", "SHI", 2000, "product.generic")
    sale = charge("tax-key-0001", {"product": "SHI", "quantity": "3"})
    assert (sale.subtotal, sale.tax_total, sale.total) == (6000, 1260, 7260)


def test_the_preview_and_the_charge_agree_to_the_cent(product):
    product("Coffee", "COF", 99, "product.generic")
    product("Water", "WAT", 110, "restaurant.drink")
    order = run(
        "sale.order.open",
        {
            "lines": [
                {"product": "COF", "quantity": "3"},
                {"product": "WAT", "quantity": "7"},
            ]
        },
    )
    run(
        "sale.order.set_discount",
        {"order_id": str(order.id), "discount_percent": "7.5", "discount_amount": 13},
    )
    preview = run("sale.checkout.preview", {"order_id": str(order.id)})
    sale = run(
        "sale.sale.complete",
        {
            "idempotency_key": "tax-key-0001",
            "order_id": str(order.id),
            "payments": [{"method": "card"}],
        },
    )
    assert (
        preview.total,
        preview.subtotal,
        preview.tax_total,
        preview.discount_amount,
    ) == (sale.total, sale.subtotal, sale.tax_total, sale.discount_amount)
    assert (
        sum(line.line_total for line in sale.lines)
        == sale.total
        == sale.subtotal + sale.tax_total
    )


# The business's tax region (TAX-F11): a business of the Canary Islands charges IGIC and one of
# Ceuta or Melilla IPSI; the regional rule beats the national one, and without a region the national one applies.


def regional_rule(region, rate, tax_type, key="product.generic"):
    return run(
        "tax.rule.create",
        {
            "country_code": "ES",
            "region_code": region,
            "tax_category_key": key,
            "rate_pct": rate,
            "tax_type": tax_type,
        },
    )


@pytest.mark.parametrize(
    ("region", "rate", "tax_type"),
    [("ES-CN", "7", "igic"), ("ES-CE", "4", "ipsi"), ("ES-ML", "4", "ipsi")],
)
def test_a_business_of_a_region_charges_its_regional_rule(product, region, rate, tax_type):
    canary = regional_rule(region, rate, tax_type)
    run("tax.settings.update", {"region_code": region})
    product("Shirt", "SHI", 10000 + int(rate) * 100, "product.generic")
    sale = charge("tax-key-0001", {"product": "SHI"})
    (line,) = sale.lines
    assert (line.tax_rate, line.tax_rule_id, line.tax_country_code, line.tax_region_code) == (
        Decimal(rate),
        canary.id,
        "ES",
        region,
    )
    assert (sale.subtotal, sale.tax_total) == (10000, int(rate) * 100)
    assert [(row.tax_type, row.rate_pct, row.base, row.tax) for row in sale.breakdown] == [
        (tax_type, Decimal(rate), 10000, int(rate) * 100)
    ]


def test_without_a_region_the_business_charges_the_national_rule(product):
    regional_rule("ES-CN", "7", "igic")
    product("Shirt", "SHI", 12100, "product.generic")
    (line,) = charge("tax-key-0001", {"product": "SHI"}).lines
    assert (line.tax_rate, line.tax_region_code) == (Decimal("21.00"), "")


@pytest.mark.parametrize("region", ["ES-CN", "ES-CE", "ES-ML"])
def test_a_category_without_its_territorys_rule_is_not_charged_with_the_national_vat(product, region):
    # Outside the VAT territory the national rule of the category (restaurant.food, 10 % VAT) never stands in for
    # the missing IGIC or IPSI: the till refuses it as a category without any rule in the peninsula.
    from apps.sale.models.sales import Sale

    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": region})
    product("Menu", "MNU", 1100, "restaurant.food")
    run("sale.department.create", {"name": "Kitchen", "tax_category_key": "restaurant.food"})
    (section,) = run("sale.department.list", {}).rows
    assert section.tax_rate_pct is None
    for attempt in (
        lambda: run("sale.checkout.preview", {"lines": [{"product": "MNU"}]}),
        lambda: charge("tax-key-0001", {"product": "MNU"}),
    ):
        with pytest.raises(Conflict) as refusal:
            attempt()
        assert refusal.value.code == "sale.no_tax_rule"
    assert not Sale.objects.exists()


def test_the_preview_and_the_sections_follow_the_business_region(product):
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    run("sale.department.create", {"name": "Clothes", "tax_category_key": "product.generic"})
    (section,) = run("sale.department.list", {}).rows
    assert section.tax_rate_pct == Decimal("7.00")
    product("Shirt", "SHI", 10700, "product.generic")
    preview = run("sale.checkout.preview", {"lines": [{"product": "SHI"}]})
    assert (preview.subtotal, preview.tax_total) == (10000, 700)
    assert [(row.tax_type, row.rate_pct) for row in preview.breakdown] == [("igic", Decimal("7.00"))]


# The tax every sale screen names (the till, the sections, the settings): the business territory's, read from
# the one place that publishes it, Taxes' settings (``tax.settings.get``; Sales has no operation of its own).


@pytest.mark.parametrize("role", sorted(SaleConfig.role_permissions))
def test_every_role_that_sells_reads_the_territorys_tax_from_taxes(db, role):
    run("tax.settings.update", {"region_code": "ES-CN"})
    assert run("tax.settings.get", {}, ctx_for(role)).tax_kind == "igic"


@pytest.mark.parametrize(
    ("region", "language", "missing"),
    [
        (None, "en", "Its VAT is missing."),
        ("ES-CN", "en", "Its IGIC is missing."),
        ("ES-ML", "en", "Its IPSI is missing."),
        (None, "es", "Falta configurar su IVA."),
        ("ES-CN", "es", "Falta configurar su IGIC."),
    ],
)
def test_a_product_without_its_tax_says_the_territorys_tax_is_missing(product, region, language, missing):
    if region:
        run("tax.settings.update", {"region_code": region})
    product("Wax", "WAX", 500, "product.generic")
    Product.objects.filter(sku="WAX").update(tax_category=None)
    with translation.override(language), pytest.raises(Conflict) as refusal:
        run("sale.sale.complete", {"idempotency_key": "tax-key-0001", "lines": [{"product": "WAX"}]})
    assert refusal.value.code == "sale.tax_category_missing"
    assert str(refusal.value.message).endswith(missing)


# The tax figure of a period (SALE-F28) is named by the tax its sales were declared with (their breakdown),
# never by the territory kept today: one family names it, a mix is a plain «Taxes» (``None``), and a period
# without sales takes the territory's, what it would declare now.


def stats(**period):
    return run("sale.sale.stats", period)


def test_the_tax_figure_of_sales_of_one_tax_is_named_by_it_whatever_the_territory_is_now(product):
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    product("Shirt", "SHI", 10700, "product.generic")
    charge("tax-key-0001", {"product": "SHI"})
    charge("tax-key-0002", {"product": "SHI"})
    assert stats().tax_kind == "igic"
    # Back to the whole country: what those sales declared does not change.
    run("tax.settings.update", {"region_code": None})
    assert stats().tax_kind == "igic"


def test_the_tax_figure_of_sales_of_two_taxes_is_a_plain_taxes(product):
    product("Shirt", "SHI", 12100, "product.generic")
    vat = charge("tax-key-0001", {"product": "SHI"})
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    igic = charge("tax-key-0002", {"product": "SHI"})
    assert [row.tax_type for row in vat.breakdown + igic.breakdown] == ["vat", "igic"]
    assert stats().tax_kind is None
    # A period that holds only one of them is named by its tax.
    yesterday = timezone.localdate() - dt.timedelta(days=1)
    Sale.objects.filter(pk=vat.id).update(business_day=yesterday)
    assert stats(date_from=str(yesterday), date_to=str(yesterday)).tax_kind == "vat"
    assert stats(date_from=str(timezone.localdate())).tax_kind == "igic"


def test_a_voided_sale_does_not_name_the_tax_figure(product):
    product("Shirt", "SHI", 12100, "product.generic")
    vat = charge("tax-key-0001", {"product": "SHI"})
    run("sale.sale.void", {"sale_id": str(vat.id), "reason": "x"})
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    charge("tax-key-0002", {"product": "SHI"})
    assert stats().tax_kind == "igic"


@pytest.mark.parametrize(
    ("region", "tax"),
    [(None, "vat"), ("ES-CN", "igic"), ("ES-CE", "ipsi"), ("ES-ML", "ipsi")],
)
def test_a_period_without_sales_names_its_tax_figure_by_the_territorys(db, region, tax):
    if region:
        run("tax.settings.update", {"region_code": region})
    figures = stats()
    assert (figures.count, figures.tax_total, figures.tax_kind) == (0, 0, tax)


@pytest.mark.parametrize(
    "families",
    [["vat", "surcharge"], ["sales_tax"]],
    ids=["vat with the equivalence surcharge", "a tax of no territory"],
)
def test_a_figure_with_a_tax_of_no_territory_is_a_plain_taxes(product, families):
    product("Shirt", "SHI", 12100, "product.generic")
    sale = charge("tax-key-0001", {"product": "SHI"})
    (row,) = Sale.objects.get(pk=sale.id).tax_breakdown
    Sale.objects.filter(pk=sale.id).update(tax_breakdown=[{**row, "tax_type": family} for family in families])
    assert stats().tax_kind is None


# ── A line without a rule: its tax category as Taxes names it, and where its rule is made (hub#1123) ──


def where_rules_are_made() -> str:
    """«Taxes › Rules» in the active language, as the Hub's menu names the app and its section."""
    tax = django_apps.get_app_config("tax")
    (rules,) = [entry for entry in tax.navigation if entry.id == "rules"]
    return f"{tax.verbose_name} › {rules.label}"


def refusals(product_sku: str) -> list[Conflict]:
    """What the check's foot (the preview) and the checkout's sheet (the charge) are refused with."""
    caught = []
    for attempt in (
        lambda: run("sale.checkout.preview", {"lines": [{"product": product_sku}]}),
        lambda: charge("tax-key-1123", {"product": product_sku}),
    ):
        with pytest.raises(Conflict) as refusal:
            attempt()
        caught.append(refusal.value)
    return caught


@pytest.mark.parametrize("language", ["en", "es"])
def test_a_line_without_a_rule_names_its_tax_category_as_taxes_does_and_where_its_rule_is_made(product, language):
    # SALE-F01, SALE-F38: a factory category by its name in the reader's language, never by its key.
    regional_rule("ES-CN", "7", "igic")
    run("tax.settings.update", {"region_code": "ES-CN"})
    product("Menu", "MNU", 1100, "restaurant.food")
    shown = run("tax.category.get", {"key": "restaurant.food"}, ctx_for(language=language)).display_name
    with translation.override(language):
        caught = refusals("MNU")
        where = where_rules_are_made()
    assert [refusal.code for refusal in caught] == ["sale.no_tax_rule", "sale.no_tax_rule"]
    quoted = {"en": "“{}”", "es": "«{}»"}[language].format
    for refusal in caught:
        assert quoted("Menu") in refusal.message
        assert quoted(shown) in refusal.message
        assert "restaurant.food" not in refusal.message
        assert where in refusal.message
    assert not Sale.objects.exists()


def test_a_tax_category_of_the_business_without_a_rule_is_named_as_it_was_typed(product):
    run("tax.category.create", {"key": "own.flowers", "name": "Fresh flowers"})
    product("Roses", "ROS", 900, "own.flowers")
    for refusal in refusals("ROS"):
        assert refusal.code == "sale.no_tax_rule"
        assert "“Fresh flowers”" in refusal.message
        assert "own.flowers" not in refusal.message


def test_a_product_of_a_deactivated_own_category_is_sold_again_once_it_is_brought_back(product):
    # TAX-F21: deactivating a category of the business's own leaves what still has it without a category to sell
    # with, until another one is chosen or the category is brought back with its rules.
    run("tax.category.create", {"key": "own.flowers", "name": "Fresh flowers"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": "own.flowers", "rate_pct": "10"})
    product("Roses", "ROS", 1100, "own.flowers")
    run("tax.category.deactivate", {"tax_category_key": "own.flowers"})
    with pytest.raises(Conflict) as refusal:
        charge("tax-key-3641", {"product": "ROS"})
    assert refusal.value.code == "sale.tax_category_missing"
    assert not Sale.objects.exists()
    run("tax.category.activate", {"tax_category_key": "own.flowers"})
    [line] = charge("tax-key-3641", {"product": "ROS"}).lines
    assert (line.tax_category_key, line.tax_rate) == ("own.flowers", Decimal("10.00"))


def test_an_open_price_section_of_a_deactivated_own_category_is_not_sold_until_it_is_brought_back(db):
    # TAX-F21: a section charges at its tax category, so a deactivated one stops it as it stops a product.
    run("tax.category.create", {"key": "own.flowers", "name": "Fresh flowers"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": "own.flowers", "rate_pct": "10"})
    run("sale.department.create", {"name": "Flowers", "tax_category_key": "own.flowers"})
    order_id = str(run("sale.order.open", {"label": "Counter"}).id)
    flowers = {"order_id": order_id, "department": "Flowers", "unit_price": 500}
    run("tax.category.deactivate", {"tax_category_key": "own.flowers"})
    with pytest.raises(Conflict) as refusal:
        run("sale.order.add_open_line", flowers)
    assert refusal.value.code == "sale.tax_category_missing"
    assert "“Flowers”" in refusal.value.message
    run("tax.category.activate", {"tax_category_key": "own.flowers"})
    run("sale.order.add_open_line", flowers)
    sale = run(
        "sale.sale.complete",
        {"idempotency_key": "tax-key-3641-section", "order_id": order_id, "payments": [{"method": "card"}]},
    )
    [sold] = sale.lines
    assert (sold.tax_category_key, sold.tax_rate, sold.line_total) == ("own.flowers", Decimal("10.00"), 500)
