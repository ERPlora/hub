"""How Sales names a check by its id (``sale.record.get``) once it is charged: by what it was called while open and the
number of the sale it became, the number a person finds it by in Sales. Another app that keeps a check's id (the orders
linked to a customer's card) shows that name, never the id, and reads the names of a whole page of checks at once
(``sale.order.names``)."""

import uuid

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import NotFound

from apps.sale.tests.conftest import HUB_DB, ctx_for, run
from base.tenancy.context import current_alias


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


def names_of(*orders) -> dict:
    rows = run("sale.order.names", {"order_ids": [str(order.id) for order in orders]}).rows
    return {row.order_id: row.name for row in rows}


@HUB_DB
def test_many_checks_are_named_at_once_as_each_one_is_by_its_id(shampoo):
    titled, untitled, voided = opened(shampoo), opened(shampoo, label=""), opened(shampoo, label="Table 7")
    paid = opened(shampoo, label="Table 9")
    sale = charged(paid)
    run("sale.order.void", {"order_id": str(voided.id)})
    names = names_of(titled, untitled, paid, voided)
    assert names == {order.id: name_of(order) for order in (titled, untitled, paid, voided)}
    assert (names[titled.id], names[paid.id], names[voided.id]) == ("Table 4", f"Table 9 · {sale.number}", "Table 7")


@HUB_DB
def test_a_check_sales_does_not_have_is_left_out_of_the_names():
    assert run("sale.order.names", {"order_ids": [str(uuid.uuid7())]}).rows == []


def one_of_each(shampoo, n: int) -> list:
    """A titled check, an untitled one and a charged one."""
    paid = opened(shampoo, label=f"Table 9{n}")
    charged(paid, key=f"records-names-{n}")
    return [opened(shampoo, label=f"Table 4{n}"), opened(shampoo, label=""), paid]


@HUB_DB
def test_naming_many_checks_costs_no_query_per_check(shampoo):
    orders = one_of_each(shampoo, 1)

    def reads() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as queries:
            names_of(*orders)
        return len(queries)

    reads()  # The first read also warms what the operation caches once.
    one = reads()
    orders += one_of_each(shampoo, 2) + one_of_each(shampoo, 3)
    assert reads() == one


@HUB_DB
def test_a_charged_check_whose_sale_the_reader_may_not_see_is_said_without_its_number(shampoo, make_user):
    # Without «See all sales» a person sees only the sales she charged or was attributed: another's number stays hidden.
    paid = opened(shampoo, label="Table 9")
    sale = charged(paid)
    employee = ctx_for("hub_employee", actor=make_user("bea", role="hub_employee"))
    assert name_of(paid) == f"Table 9 · {sale.number}"  # positive control
    assert run("sale.record.get", {"order_id": str(paid.id)}, employee).name == "Table 9"
    assert [row.name for row in run("sale.order.names", {"order_ids": [str(paid.id)]}, employee).rows] == ["Table 9"]


def charged_by(person, order, key: str):
    return run("sale.sale.complete", {"idempotency_key": key, "order_id": str(order.id), "payments": [{"method": "cash"}]}, person)


@HUB_DB
def test_a_charged_check_is_said_with_its_number_to_whoever_charged_it(shampoo, make_user):
    bea = ctx_for("hub_employee", actor=make_user("bea", role="hub_employee"))
    paid = opened(shampoo, label="Table 9")
    sale = charged_by(bea, paid, "records-own-0001")
    assert run("sale.record.get", {"order_id": str(paid.id)}, bea).name == f"Table 9 · {sale.number}"


@HUB_DB
def test_a_charged_check_with_no_title_whose_sale_the_reader_may_not_see_has_no_name_for_her(shampoo, make_user):
    # Nothing of it is hers to read: it is left out as a check Sales does not have, never said by an empty name.
    bea = ctx_for("hub_employee", actor=make_user("bea", role="hub_employee"))
    cleo = ctx_for("hub_employee", actor=make_user("cleo", role="hub_employee"))
    paid = opened(shampoo, label="")
    sale = charged_by(bea, paid, "records-own-0002")
    assert run("sale.record.get", {"order_id": str(paid.id)}, bea).name == sale.number  # positive control
    assert run("sale.order.names", {"order_ids": [str(paid.id)]}, cleo).rows == []
    with pytest.raises(NotFound) as missing:
        run("sale.record.get", {"order_id": str(paid.id)}, cleo)
    assert missing.value.code == "sale.order_not_found"
