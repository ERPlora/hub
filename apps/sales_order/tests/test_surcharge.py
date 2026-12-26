"""A product with the equivalence surcharge (SALES_ORDER-F02, F04, F06, TAX-F06): the catalog, the order and its
breakdown say its VAT and its surcharge apart, each closed to the cent on its base as the invoice closes them, so the
order adds up to the invoice it becomes."""

from decimal import Decimal

import pytest

from .conftest import HUB_DB, prices_with_tax, product, run, take

pytestmark = [HUB_DB, pytest.mark.usefixtures("issuer", "nothing_leaves")]


def surcharge(key: str, rate: str) -> None:
    """Taxes › Rules: an equivalence surcharge under the national rule of ``key``."""
    [rule] = [row for row in run("tax.rule.list", {"tax_category_key": key}).rows if row.country_code == "ES" and not row.region_code]
    run("tax.rule.create", {"country_code": "ES", "tax_category_key": key, "rate_pct": rate, "tax_type": "surcharge", "parent_id": str(rule.id)})


@pytest.fixture
def hinge(shop):
    """A hardware shop's hinge at 2,37 € without VAT, whose generic tax category carries 21 % VAT and 5,2 % surcharge."""
    prices_with_tax(False)
    surcharge("product.generic", "5.2")
    return product("Bisagra de acero", "BIS-01", 237, initial_stock="500")


def rates(order) -> list[tuple]:
    return [(rate.rate, rate.surcharge_rate, rate.base, rate.tax, rate.surcharge) for rate in order.rates]


def test_the_catalog_says_the_vat_of_a_product_and_its_surcharge_apart(shop, hinge):
    [row] = [row for row in run("sales_order.order.catalog", {"customer_id": str(shop.arcos.id), "search": "Bisagra"}).rows]

    assert (row.price, row.tax_rate, row.surcharge_rate) == (237, Decimal("21.00"), Decimal("5.20"))


def test_a_pending_order_closes_its_vat_and_its_surcharge_apart(shop, hinge):
    order = take(shop.arcos, (hinge, 20))

    assert [(line.tax_rate, line.surcharge_rate, line.amount) for line in order.lines] == [
        (Decimal("21.00"), Decimal("5.20"), 4740)
    ]
    # 21 % of 47,40 € is 9,95 € and 5,2 % is 2,46 €: 12,41 €, never the 12,42 € of a combined 26,2 %.
    assert rates(order) == [(Decimal("21.00"), Decimal("5.20"), 4740, 995, 246)]
    assert (order.base_amount, order.tax_amount, order.total_amount) == (4740, 1241, 5981)
    read = run("sales_order.order.get", {"number": order.number})
    assert (rates(read), read.total_amount, read.tax_changed) == (rates(order), 5981, False)
    # The list says the total the order was saved with.
    [row] = run("sales_order.order.list", {"search": order.number}).rows
    assert row.total_amount == 5981


def test_a_delivered_order_is_paid_by_its_invoice_and_its_breakdown_adds_up_to_it(shop, hinge):
    order = take(shop.arcos, (hinge, 20), (shop.water, 6))

    done = run("sales_order.order.deliver", {"number": order.number, "payment": "cash"})

    invoice = run("invoice.invoice.get", {"invoice_id": str(done.invoice_id)})
    assert done.total_amount == invoice.total_amount == order.total_amount
    by_invoice = [(item.rate, item.surcharge_rate, item.base, item.quota, item.surcharge_quota) for item in invoice.tax_breakdown]
    assert sorted(by_invoice) == sorted(rates(done)) == [
        (Decimal("10.00"), Decimal("0.00"), 4140, 414, 0),
        (Decimal("21.00"), Decimal("5.20"), 4740, 995, 246),
    ]
    assert done.base_amount + sum(rate.tax + rate.surcharge for rate in done.rates) == done.total_amount


def test_an_order_taken_before_its_surcharge_applies_is_read_and_delivered_with_today_s(shop):
    prices_with_tax(False)
    hinge = product("Bisagra de acero", "BIS-01", 237, initial_stock="500")
    order = take(shop.arcos, (hinge, 20))
    assert rates(order) == [(Decimal("21.00"), Decimal("0.00"), 4740, 995, 0)]
    surcharge("product.generic", "5.2")

    pending = run("sales_order.order.get", {"number": order.number})
    assert (pending.tax_changed, rates(pending), pending.total_amount) == (True, [(Decimal("21.00"), Decimal("5.20"), 4740, 995, 246)], 5981)

    done = run("sales_order.order.deliver", {"number": order.number, "payment": "credit", "order_version": pending.version})
    invoice = run("invoice.invoice.get", {"invoice_id": str(done.invoice_id)})
    assert (rates(done), done.total_amount, invoice.total_amount) == ([(Decimal("21.00"), Decimal("5.20"), 4740, 995, 246)], 5981, 5981)
