"""Delivering an order that changed since it was taken (SALES_ORDER-F06, F09): a VAT rate that changed in Taxes is the
one its window shows and its invoice takes, an order changed by someone else while its window was open is not invoiced,
and a product deleted since is named, by the name the order keeps of it."""

from decimal import Decimal

import pytest
from live.context import OperationContext
from live.errors import Conflict

from .conftest import HUB_DB, A, lines, run, take

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves", "thursday")]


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


def test_whoever_sees_the_orders_and_not_taxes_reads_a_pending_order_as_it_was_taken(shop):
    order = take(shop.plaza, (shop.beer, 10), (shop.water, 6))
    rate_from_today("product.generic", "22")
    viewer = OperationContext(scope=A, actor="viewer", permissions=frozenset({"sales_order.view"}), language="en")

    seen = run("sales_order.order.get", {"id": str(order.id)}, viewer)

    assert (figures(seen), seen.tax_changed) == (figures(order), False)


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


def test_an_order_whose_tax_category_was_deactivated_is_not_delivered_and_says_which_one_to_restore(shop):
    run("tax.category.create", {"key": "shop.flowers", "name": "Flores"})
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": "shop.flowers", "rate_pct": "10"})
    roses = run("inventory.product.create", {"name": "Rosas", "sku": "ROS-01", "price": 900, "tax_category_key": "shop.flowers"})
    order = take(shop.plaza, (shop.beer, 10), (roses, 2))
    run("tax.category.deactivate", {"tax_category_key": "shop.flowers"})

    with pytest.raises(Conflict) as refused:
        run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash"})

    assert (refused.value.code, refused.value.message) == (
        "invoice.tax_category_inactive",
        "“Rosas” cannot be sold: its tax category “Flores” is deactivated. Restore it in Taxes › Categories.",
    )
    assert run("sales_order.order.get", {"id": str(order.id)}).status == "pending"

    run("tax.category.activate", {"tax_category_key": "shop.flowers"})
    assert run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash"}).status == "invoiced"


CHANGED = "This order changed while it was being delivered. Nothing was invoiced: check its total and issue the invoice again."


def test_an_order_changed_by_someone_else_while_its_window_was_open_is_not_invoiced(shop):
    order = take(shop.plaza, (shop.beer, 2))
    seen = run("sales_order.order.get", {"id": str(order.id)})
    run("sales_order.order.update", {"id": str(order.id), "lines": lines((shop.beer, 9))})

    with pytest.raises(Conflict) as refused:
        run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash", "order_version": seen.version})

    assert (refused.value.code, refused.value.message) == ("sales_order.order_changed", CHANGED)
    now = run("sales_order.order.get", {"id": str(order.id)})
    assert (now.status, now.version, run("invoice.invoice.list", {}).total) == ("pending", seen.version + 1, 0)
    done = run("sales_order.order.deliver", {"id": str(order.id), "payment": "cash", "order_version": now.version})
    assert (done.status, done.total_amount) == ("invoiced", now.total_amount)


def test_only_a_change_moves_the_order_s_version(shop):
    order = take(shop.plaza, (shop.beer, 2))
    run("sales_order.order.update", {"id": str(order.id), "note": ""})
    assert run("sales_order.order.get", {"id": str(order.id)}).version == order.version
    run("sales_order.order.update", {"id": str(order.id), "note": "Por la tarde"})
    assert run("sales_order.order.get", {"id": str(order.id)}).version == order.version + 1


HONEY_GONE = "“Caja de miel” is no longer sold: take it out of the order."


def honey_order_deleted(shop):
    """An order of beer and honey, the honey deleted from Inventory after it was taken."""
    honey = run("inventory.product.create", {"name": "Caja de miel", "sku": "MIE-01", "price": 1200, "tax_category_key": "product.generic"})
    order = take(shop.plaza, (shop.beer, 2), (honey, 3))
    run("inventory.product.delete", {"id": str(honey.id)})
    return order, honey


@pytest.mark.parametrize(
    "send",
    [
        lambda order, shop, honey: ("sales_order.order.update", {"id": str(order.id), "lines": lines((shop.beer, 2), (honey, 3))}),
        lambda order, shop, honey: ("sales_order.order.deliver", {"id": str(order.id), "lines": lines((shop.beer, 2), (honey, 3)), "payment": "cash"}),
        lambda order, shop, honey: ("sales_order.order.deliver", {"id": str(order.id), "payment": "cash"}),
    ],
    ids=["changed", "changed and delivered", "delivered from the list"],
)
def test_a_product_deleted_after_the_order_was_taken_is_named_by_its_line(shop, send):
    order, honey = honey_order_deleted(shop)

    with pytest.raises(Conflict) as refused:
        run(*send(order, shop, honey))

    assert (refused.value.code, refused.value.message, refused.value.fields) == (
        "sales_order.product_gone",
        HONEY_GONE,
        {"lines.1.product_id": HONEY_GONE},
    )
    assert (run("sales_order.order.get", {"id": str(order.id)}).status, run("invoice.invoice.list", {}).total) == ("pending", 0)
