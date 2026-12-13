"""Models of Sales orders: UUIDv7 keys, one line per product of an order, a number per order and a counter per year."""

import datetime as dt
import uuid
from decimal import Decimal

import pytest
from django.db import IntegrityError
from live.operations import atomic

from apps.sales_order.models import OrderCounter, SalesOrder, SalesOrderLine

from .conftest import HUB_DB

pytestmark = HUB_DB


def order(number="P-2026-0001", **fields):
    return SalesOrder.objects.create(
        **{
            "number": number,
            "customer_id": uuid.uuid7(),
            "customer_name": "Bar La Plaza",
            "delivery_date": dt.date(2026, 12, 11),
            **fields,
        }
    )


def line(of, product_id=None, **fields):
    return SalesOrderLine.objects.create(
        **{
            "order": of,
            "position": 1,
            "product_id": product_id or uuid.uuid7(),
            "name": "Cerveza rubia caja 24 × 33 cl",
            "unit": "ud",
            "boxes": 10,
            "unit_price": 1596,
            "tax_category_key": "product.generic",
            "tax_rate": Decimal("21"),
            "amount": 15960,
            **fields,
        }
    )


def rejected(constraint, action):
    with pytest.raises(IntegrityError) as excinfo, atomic():
        action()
    assert constraint in str(excinfo.value)


def test_an_order_is_born_pending_with_a_uuid7_key_and_no_invoice():
    made = order()
    assert made.id.version == 7
    assert (made.status, made.invoice_id, made.invoice_number, made.payment, made.estimated) == (
        SalesOrder.Status.PENDING,
        None,
        "",
        "",
        False,
    )
    assert str(made) == "P-2026-0001"


def test_two_orders_never_share_a_number():
    order()
    rejected("sales_order_number_unique", order)


def test_an_order_has_one_line_per_product():
    made = order()
    first = line(made)
    rejected("sales_order_line_product_unique", lambda: line(made, first.product_id, position=2))


def test_a_line_orders_at_least_one_box_and_its_kilos_are_positive():
    made = order()
    rejected("sales_order_line_boxes_positive", lambda: line(made, boxes=0))
    rejected("sales_order_line_kilos_positive", lambda: line(made, kilos=Decimal("0"), weighed=True))


def test_a_discount_goes_from_zero_to_a_hundred():
    made = order()
    rejected("sales_order_line_discount_range", lambda: line(made, discount=Decimal("100.01")))
    assert line(made, discount=Decimal("100")).discount == Decimal("100")


def test_the_lines_follow_their_position():
    made = order()
    second = line(made, position=2)
    first = line(made, position=1)
    assert list(made.lines.all()) == [first, second]


def test_the_counter_keeps_one_row_per_year():
    OrderCounter.objects.create(year=2026)
    rejected("sales_order_counter_year_unique", lambda: OrderCounter.objects.create(year=2026))
    assert OrderCounter.objects.get(year=2026).last == 0
