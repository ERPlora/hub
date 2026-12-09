"""How Sales names a check by its id (``sale.record.get``) once it is charged: by what it was called while open and the
number of the sale it became, the number a person finds it by in Sales. Another app that keeps a check's id (the orders
linked to a customer's card) shows that name, never the id."""

import pytest

from apps.sale.tests.conftest import HUB_DB, run


@pytest.fixture
def shampoo(product):
    return product("Shampoo", "SHP", 1210, "product.generic")


def opened(shampoo, label: str = "Table 4"):
    return run("sale.order.open", {"label": label, "lines": [{"product_id": str(shampoo.id)}]})


def charged(order, key: str = "records-0001"):
    return run("sale.sale.complete", {"idempotency_key": key, "order_id": str(order.id), "payments": [{"method": "cash"}]})


def name_of(order) -> str:
    return run("sale.record.get", {"order_id": str(order.id)}).name


@HUB_DB
def test_an_open_check_is_said_by_its_title(shampoo):
    assert name_of(opened(shampoo)) == "Table 4"


@HUB_DB
def test_a_charged_check_is_said_by_its_title_and_the_number_of_its_sale(shampoo):
    order = opened(shampoo)
    sale = charged(order)
    assert name_of(order) == f"Table 4 · {sale.number}"


@HUB_DB
def test_a_charged_check_with_no_title_is_said_by_the_number_of_its_sale(shampoo):
    # Open, it is said by what is left to charge and its hour; charged, nothing is left: its sale names it.
    order = opened(shampoo, label="")
    sale = charged(order)
    assert name_of(order) == sale.number


@HUB_DB
def test_a_voided_check_keeps_the_name_it_had_open(shampoo):
    order = opened(shampoo)
    run("sale.order.void", {"order_id": str(order.id)})
    assert name_of(order) == "Table 4"


@HUB_DB
def test_a_check_charged_in_parts_is_said_by_the_numbers_of_its_sales_in_the_order_they_were_charged(shampoo):
    order = run(
        "sale.order.open",
        {"label": "Table 4", "lines": [{"product_id": str(shampoo.id)}, {"product_id": str(shampoo.id)}]},
    )
    first_line = order.lines[0].id
    first = run(
        "sale.sale.complete",
        {"idempotency_key": "records-0001", "order_id": str(order.id), "line_ids": [str(first_line)], "payments": [{"method": "cash"}]},
    )
    assert name_of(order) == "Table 4"  # still open: what is left to charge is on it
    second = charged(order, key="records-0002")
    assert name_of(order) == f"Table 4 · {first.number}, {second.number}"
