"""Delivering an order that changed since it was taken (SALES_ORDER-F06, F09): a VAT rate that changed in Taxes is the
one its window shows and its invoice takes, and a product no longer sold is named."""

import datetime as dt
from decimal import Decimal

import pytest
from django.utils import timezone
from live.errors import Conflict

from .conftest import HUB_DB, run, take

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]


@pytest.fixture(autouse=True)
def thursday(monkeypatch):
    """Thursday 10 December 2026 at noon in Madrid."""
    monkeypatch.setattr(timezone, "now", lambda: dt.datetime(2026, 12, 10, 11, 0, tzinfo=dt.UTC))


def rate_from_today(key: str, rate: str) -> None:
    """Taxes › Rules (TAX-F07): the rule of ``key`` ends yesterday and another, at ``rate``, applies from today."""
    [rule] = [row for row in run("tax.rule.list", {"tax_category_key": key}).rows if row.country_code == "ES" and not row.region_code]
    run("tax.rule.end", {"id": str(rule.id), "valid_to": "2026-12-09"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": key, "rate_pct": rate, "valid_from": "2026-12-10"})


def figures(order) -> tuple:
    return [line.tax_rate for line in order.lines], [(rate.rate, rate.tax) for rate in order.rates], order.total_amount


def test_a_pending_order_reads_with_today_s_vat_and_says_it_changed(shop):
    order = take(shop.plaza, (shop.beer, 10), (shop.water, 6))
    assert (figures(order), order.tax_changed) == (
        ([Decimal("21.00"), Decimal("10.00")], [(Decimal("21.00"), 3352), (Decimal("10.00"), 414)], 23866),
        False,
    )

    rate_from_today("product.generic", "22")
    seen = run("sales_order.order.get", {"id": str(order.id)})

    assert (figures(seen), seen.tax_changed) == (
        ([Decimal("22.00"), Decimal("10.00")], [(Decimal("22.00"), 3511), (Decimal("10.00"), 414)], 24025),
        True,
    )
    # The list keeps the order as it was taken until it is delivered.
    assert run("sales_order.order.list", {}).rows[0].total_amount == 23866


def test_the_invoice_of_an_order_whose_vat_changed_is_the_total_its_window_showed(shop):
    order = take(shop.plaza, (shop.beer, 10), (shop.water, 6))
    rate_from_today("product.generic", "22")
    seen = run("sales_order.order.get", {"id": str(order.id)})

    done = run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash"})
    invoice = run("invoice.invoice.get", {"invoice_id": str(done.invoice_id)})

    assert (invoice.total_amount, done.total_amount) == (seen.total_amount, seen.total_amount)
    assert (figures(done), done.tax_changed) == (figures(seen), False)


def test_an_order_whose_vat_rule_went_is_not_delivered_and_says_which_rule_is_missing(shop):
    run("tax.category.create", {"key": "shop.flowers", "name": "Flores"})
    rule = run("tax.rule.create", {"country_code": "ES", "tax_category_key": "shop.flowers", "rate_pct": "10"})
    roses = run("inventory.product.create", {"name": "Rosas", "sku": "ROS-01", "price": 900, "tax_category_key": "shop.flowers"})
    order = take(shop.plaza, (shop.beer, 10), (roses, 2))
    run("tax.rule.deactivate", {"id": str(rule.id)})

    assert run("sales_order.order.get", {"id": str(order.id)}).tax_changed is False
    with pytest.raises(Conflict) as refused:
        run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash"})

    reason = (
        "“Rosas” cannot be ordered yet: no tax rule applies to its tax category “Flores” here. Create its rule in "
        "Taxes › Rules."
    )
    assert (refused.value.code, refused.value.message, refused.value.fields) == (
        "sales_order.no_tax_rule",
        reason,
        {"lines.1.product_id": reason},
    )
    assert run("sales_order.order.get", {"id": str(order.id)}).status == "pending"
