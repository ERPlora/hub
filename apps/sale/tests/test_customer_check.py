"""A check as its customer reads it from a page without a session: what valuing it asks of a caller that holds no
permission of the business, and what the customer reads of each valued line."""

import uuid
from decimal import Decimal

from live.operations import get

from apps.sale.customer_check import VALUING, customer_line
from apps.sale.schemas.checkout import PreviewLineOut


def test_valuing_holds_what_reading_and_valuing_a_check_ask():
    asked = {get(name).permission for name in ("sale.order.get", "sale.checkout.preview")}
    # Sales values each set menu of the check again with Menus.
    assert VALUING == asked | {"combo.view"}


def test_the_customer_reads_what_a_line_is_and_what_it_comes_to_and_neither_its_taxes_nor_its_note():
    line_id = uuid.uuid4()
    valued = PreviewLineOut(
        order_line_id=line_id, name="Menu of the day", quantity=Decimal("2.000"), unit="unit", unit_price=1350,
        price_quantity=Decimal(1), pricing_unit="ud", discount_percent=Decimal(0), is_gift=False, service_id=None, paid_by_voucher=False, voucher_name="",
        voucher_remaining=None, tax_category_key="restaurant.food", tax_rate=Decimal(10), net_amount=2455,
        tax_amount=245, line_total=2700, listed_amount=2700, modifiers=["Without onion"], notes="Calle Mayor 3 · +34600111222", is_child=False, combo_name="Menu of the day",
        components=["Lentils", "Hake"],
    )
    assert customer_line(valued) == {
        "id": line_id, "name": "Menu of the day", "quantity": Decimal("2.000"), "unit": "unit",
        "modifiers": ["Without onion"], "components": ["Lentils", "Hake"], "is_child": False, "amount": 2700,
    }
