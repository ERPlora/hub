"""Which card an open order is for, as Customers keeps it (CUSTOMER-F19): what the till puts back on a check picked up
again and what Sales charges a check to when the charge names nobody; and the orders of a card, newest first
(``orders_link.pg``), each said as Sales names it, never by its id."""

import dataclasses
import uuid
from datetime import timedelta

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from django.utils import timezone
from live.errors import AppInactive
from live.operations import get, registry

from apps.customer.models import Customer, OrderLink
from apps.customer.queries.orders import SALES_CHECK_NAMES, linked_customer_id
from apps.customer.schemas.orders import OrderIn, OrderListIn
from base.tenancy.context import current_alias

from .conftest import HUB_DB, NOW, card, ctx_for, run


pytestmark = HUB_DB


def test_an_order_is_for_the_live_card_linked_to_it_and_for_nobody_otherwise():
    order = uuid.uuid7()
    assert linked_customer_id(order) is None
    ana = Customer.objects.create(name="Ana García")
    OrderLink.objects.create(order_id=order, customer=ana)
    assert linked_customer_id(order) == ana.id
    assert linked_customer_id(uuid.uuid7()) is None
    Customer.objects.filter(pk=ana.pk).update(deleted_at=timezone.now())
    assert linked_customer_id(order) is None


def test_the_customer_of_an_order():
    order = uuid.uuid7()
    ana = card("Ana")
    assert run("customer.order.customer", OrderIn(order_id=order)).customer_id is None
    OrderLink.objects.create(order_id=order, customer=ana)
    assert run("customer.order.customer", OrderIn(order_id=order)).model_dump() == {
        "order_id": order,
        "customer_id": ana.id,
    }
    Customer.objects.filter(pk=ana.pk).update(deleted_at=timezone.now())
    # A card that is no longer available is no customer of the order: the till asks again.
    assert run("customer.order.customer", OrderIn(order_id=order)).customer_id is None


def test_the_orders_of_a_customer_newest_first():
    ana = card("Ana")
    old = OrderLink.objects.create(
        order_id=uuid.uuid7(), customer=ana, linked_at=NOW - timedelta(hours=1)
    )
    new = OrderLink.objects.create(order_id=uuid.uuid7(), customer=ana, linked_at=NOW)
    OrderLink.objects.create(order_id=uuid.uuid7(), customer=card("Bea"))
    page = run("customer.order.list", OrderListIn(customer_id=ana.id))
    assert [row.order_id for row in page.rows] == [new.order_id, old.order_id]


def a_check(label: str):
    """An open check of Sales, opened by its own operation."""
    op = get("sale.order.open")
    return op(ctx_for(), op.input.model_validate({"label": label}))


def names_of_the_orders(customer, ctx=None) -> list:
    op = get("customer.order.list")
    return [row.name for row in op(ctx or ctx_for(), OrderListIn(customer_id=customer.id)).rows]


def test_each_order_of_a_customer_is_said_as_sales_names_it_never_by_its_id():
    ana = card("Ana")
    OrderLink.objects.create(order_id=a_check("Table 4").id, customer=ana, linked_at=NOW - timedelta(hours=1))
    OrderLink.objects.create(order_id=a_check("Terrace 2").id, customer=ana, linked_at=NOW)
    assert names_of_the_orders(ana) == ["Terrace 2", "Table 4"]


def test_an_order_the_reader_may_not_read_in_sales_is_listed_without_a_name():
    ana = card("Ana")
    OrderLink.objects.create(order_id=a_check("Table 4").id, customer=ana)
    allowed = ctx_for()
    assert names_of_the_orders(ana, allowed) == ["Table 4"]  # positive control
    assert names_of_the_orders(ana, ctx_for(permissions=set(allowed.permissions) - {"sale.view_sale"})) == [None]


def test_an_order_sales_no_longer_has_is_listed_without_a_name():
    ana = card("Ana")
    OrderLink.objects.create(order_id=uuid.uuid7(), customer=ana)
    assert names_of_the_orders(ana) == [None]


@pytest.mark.parametrize("sales", ["off", "absent"])
def test_without_sales_the_orders_are_listed_without_a_name(sales, monkeypatch):
    ana = card("Ana")
    OrderLink.objects.create(order_id=a_check("Table 4").id, customer=ana)
    if sales == "absent":
        monkeypatch.delitem(registry, SALES_CHECK_NAMES)
    else:

        def off(ctx, data):
            raise AppInactive("Sales is off.")

        monkeypatch.setitem(registry, SALES_CHECK_NAMES, dataclasses.replace(registry[SALES_CHECK_NAMES], fn=off))
    assert names_of_the_orders(ana) == [None]


def test_naming_the_orders_of_a_page_costs_no_query_per_order():
    # The list is read again with every purchase recorded, voided or refunded on the card: one page of 50 orders costs
    # what one order does, as Sales names them all in one read.
    ana = card("Ana")
    OrderLink.objects.create(order_id=a_check("Table 1").id, customer=ana)

    def reads() -> int:
        with CaptureQueriesContext(connections[current_alias()]) as queries:
            names_of_the_orders(ana)
        return len(queries)

    reads()  # The first read also warms what the operation caches once.
    one = reads()
    for number in range(2, 12):
        OrderLink.objects.create(order_id=a_check(f"Table {number}").id, customer=ana)
    assert reads() == one
