"""What the operations of Sales orders accept: the lines of an order, the order to deliver and how it is paid, the
weights, and the lists' pages and filters."""

import datetime as dt
import uuid
from decimal import Decimal

import pydantic
import pytest

from apps.sales_order.schemas.orders import DeliverIn, LineIn, OrderIn, OrderListIn, OrderPatchIn, OrderRefIn

PRODUCT = uuid.uuid7()
OTHER = uuid.uuid7()
CUSTOMER = uuid.uuid7()


def invalid_fields(schema, **data) -> set[str]:
    with pytest.raises(pydantic.ValidationError) as excinfo:
        schema(**data)
    return {".".join(str(part) for part in error["loc"]) for error in excinfo.value.errors()}


def lines(*boxes: int) -> list[dict]:
    return [{"product_id": str(uuid.uuid7()), "boxes": count} for count in boxes]


def test_a_line_orders_whole_boxes_with_an_optional_discount():
    # Without a typed discount, the line takes its Price lists rule's when it is saved.
    line = LineIn(product_id=PRODUCT, boxes=10)
    assert (line.boxes, line.discount) == (10, None)
    assert LineIn(product_id=PRODUCT, boxes=1, discount="5,5".replace(",", ".")).discount == Decimal("5.5")


@pytest.mark.parametrize(
    ("fields", "field"),
    [
        ({"boxes": 0}, "boxes"),
        ({"boxes": 10000}, "boxes"),
        ({"discount": "-1"}, "discount"),
        ({"discount": "100.01"}, "discount"),
        ({"discount": "5.555"}, "discount"),
    ],
)
def test_a_line_refuses(fields, field):
    assert invalid_fields(LineIn, **{"product_id": PRODUCT, "boxes": 1, **fields}) == {field}


def test_an_order_takes_a_customer_and_one_to_a_hundred_lines_each_of_another_product():
    order = OrderIn(customer_id=CUSTOMER, lines=lines(1, 2))
    assert (order.delivery_date, order.note) == (None, "")
    assert invalid_fields(OrderIn, customer_id=CUSTOMER, lines=[]) == {"lines"}
    assert invalid_fields(OrderIn, customer_id=CUSTOMER, lines=lines(*[1] * 101)) == {"lines"}
    same = [{"product_id": str(PRODUCT), "boxes": 1}, {"product_id": str(PRODUCT), "boxes": 2}]
    assert invalid_fields(OrderIn, customer_id=CUSTOMER, lines=same) == {"lines"}
    assert invalid_fields(OrderIn, lines=lines(1)) == {"customer_id"}
    assert invalid_fields(OrderIn, customer_id=CUSTOMER, lines=lines(1), note="x" * 2001) == {"note"}


def test_an_order_is_named_by_its_id_or_its_number():
    assert OrderRefIn(number=" P-2026-0142 ").number == "P-2026-0142"
    assert OrderRefIn(id=uuid.uuid7()).number is None
    assert invalid_fields(OrderRefIn) == {"number"}


def test_a_change_carries_only_what_was_sent():
    change = OrderPatchIn(number="P-2026-0142", note="Por la tarde")
    assert change.model_dump(exclude_unset=True) == {"number": "P-2026-0142", "note": "Por la tarde"}


def test_delivering_names_a_pending_order_or_brings_a_new_one_and_says_how_it_is_paid():
    saved = DeliverIn(number="P-2026-0142", payment="cash")
    assert (saved.payment, saved.days, saved.weights) == ("cash", 30, [])
    new = DeliverIn(customer_id=CUSTOMER, lines=lines(2), payment="credit", days=60, delivery_date=dt.date(2026, 12, 14))
    assert (new.days, len(new.lines)) == (60, 1)
    assert invalid_fields(DeliverIn, payment="cash") == {"number"}
    assert invalid_fields(DeliverIn, customer_id=CUSTOMER, payment="cash") == {"lines"}
    assert invalid_fields(DeliverIn, number="P-1", payment="cheque") == {"payment"}
    assert invalid_fields(DeliverIn, number="P-1", payment="credit", days=45) == {"days"}


@pytest.mark.parametrize(("kilos", "valid"), [("10.35", True), ("0", False), ("10.3555", False), ("-1", False)])
def test_a_weight_is_kilos_above_zero_with_up_to_three_decimals(kilos, valid):
    data = {"number": "P-1", "payment": "cash", "weights": [{"product_id": str(PRODUCT), "kilos": kilos}]}
    if valid:
        assert DeliverIn(**data).weights[0].kilos == Decimal(kilos)
    else:
        assert invalid_fields(DeliverIn, **data) == {"weights.0.kilos"}


def test_the_list_pages_up_to_a_hundred_and_filters_by_status():
    assert OrderListIn().model_dump() == {
        "limit": 50,
        "offset": 0,
        "search": None,
        "status": None,
        "customer_id": None,
        "sort": "created_at",
        "dir": "desc",
    }
    assert invalid_fields(OrderListIn, limit=101) == {"limit"}
    assert invalid_fields(OrderListIn, status="delivered") == {"status"}
