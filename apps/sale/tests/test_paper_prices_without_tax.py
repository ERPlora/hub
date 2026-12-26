"""A business that sells with its prices without VAT (SALE-F34, «Prices include VAT» off): each line of its papers says
its amount without VAT, what its quantity and its price make, and the VAT goes under the subtotal, so the lines add up
to the subtotal and the subtotal and the VAT to the total. The receipt the printer prints and its PDF lay out the same
document (SALE-F29); the bill taken to the table does too (SALE-F21)."""

import pytest

from apps.sale import paper
from apps.sale.queries.receipt_pdf import receipt_page
from apps.sale.tests.conftest import HUB_DB, ctx_for, run

pytestmark = HUB_DB

LETTERHEAD = {"name": "Bar Ana SL", "tax_id": "B12345674", "lines": ["Calle Mayor 1"]}


@pytest.fixture
def cheese(product):
    run("sale.settings.update", {"default_tax_included": False})
    product("Cheese", "CHE", 1990, "restaurant.food", unit="kg", pricing_unit="kg")
    product("Coffee", "COF", 150, "restaurant.drink")


LINES = [{"product": "CHE", "quantity": "2"}, {"product": "COF", "quantity": "2"}]


def charged():
    out = run("sale.sale.complete", {"idempotency_key": "net-paper", "lines": LINES, "payments": [{"method": "card"}]})
    return run("sale.sale.get", {"sale_id": str(out.id)})


def test_each_line_of_the_receipt_says_its_amount_without_vat(cheese):
    sale = charged()
    _kind, document = paper.receipt(sale, letterhead=LETTERHEAD, footer="", duplicate=False)
    # 2 kg × 19,90 € / kg is 39,80 €, and 2 × 1,50 € is 3,00 €: never the amounts with their VAT.
    assert [item["total"] for item in document["items"]] == [39.8, 3.0]
    assert document["subtotal"] == 42.8
    assert round(document["subtotal"] + document["tax_amount"], 2) == document["total"] == sale.total / 100


def test_the_pdf_of_the_receipt_says_the_same_amounts(cheese):
    sale = charged()
    kind, document = paper.receipt(sale, letterhead=LETTERHEAD, footer="", duplicate=False)
    page = receipt_page(ctx_for(), kind, document, None, sale.currency)
    assert "39.80" in page and "43.78" not in page


def test_each_line_of_the_bill_says_its_amount_without_vat(cheese):
    order = run("sale.order.open", {"lines": LINES, "label": "Table 4"})
    valued = run("sale.checkout.preview", {"order_id": str(order.id)})
    document = paper.bill(valued, label="Table 4", letterhead=LETTERHEAD, decimals=2)
    assert [item["total"] for item in document["items"]] == [39.8, 3.0]
    assert round(document["subtotal"] + document["tax_amount"], 2) == document["total"]
