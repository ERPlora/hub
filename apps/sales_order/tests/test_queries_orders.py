"""The orders and one order (SALES_ORDER-F08, F09): newest first, found by number or customer, filtered by status,
sorted and paged, and one order with its lines and its VAT by rate."""

import uuid

import pytest
from live.errors import NotFound

from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, run, take

pytestmark = HUB_DB


def numbers(**asked) -> list[str]:
    return [row.number for row in run("sales_order.order.list", asked).rows]


def test_the_orders_come_newest_first_with_what_the_list_shows(shop):
    first = take(shop.plaza, (shop.beer, 10))
    second = take(shop.arcos, (shop.loin, 2))

    page = run("sales_order.order.list", {})

    assert (page.total, [row.number for row in page.rows]) == (2, [second.number, first.number])
    row = page.rows[0]
    assert (row.customer_name, row.taken_by_name, row.status, row.total_amount, row.estimated, row.invoice_number) == (
        "Bar Los Arcos",
        "tester",
        "pending",
        8910,
        True,
        "",
    )


def test_an_order_is_found_by_its_number_or_its_customer_and_filtered_by_status(shop):
    plaza = take(shop.plaza, (shop.beer, 10))
    arcos = take(shop.arcos, (shop.beer, 1))
    run("sales_order.order.cancel", {"id": str(arcos.id)})

    assert numbers(search="plaza") == [plaza.number]
    assert numbers(search=arcos.number.lower()) == [arcos.number]
    assert numbers(status="cancelled") == [arcos.number]
    assert numbers(status="pending") == [plaza.number]
    assert numbers(customer_id=str(shop.plaza.id)) == [plaza.number]


def test_it_sorts_by_a_column_with_the_newest_breaking_ties(shop):
    small = take(shop.plaza, (shop.beer, 1))
    big = take(shop.arcos, (shop.beer, 9))
    other = take(shop.arcos, (shop.beer, 1))

    assert numbers(sort="total_amount", dir="desc") == [big.number, other.number, small.number]
    assert numbers(sort="customer_name", dir="asc") == [small.number, other.number, big.number]


def test_it_pages(shop):
    made = [take(shop.arcos, (shop.beer, 1)).number for _ in range(3)]
    assert numbers(limit=2) == made[::-1][:2]
    assert numbers(limit=2, offset=2) == made[:1]


def test_one_order_reads_whole_by_its_id_or_its_number(shop):
    order = take(shop.plaza, (shop.beer, 10), (shop.loin, 2), note="Por la tarde")

    by_number = run("sales_order.order.get", {"number": order.number})

    assert by_number == run("sales_order.order.get", {"id": str(order.id)})
    assert ([line.name for line in by_number.lines], by_number.note, by_number.to_weigh) == (
        ["Cerveza rubia caja 24 × 33 cl", "Lomo de cerdo caja"],
        "Por la tarde",
        1,
    )


def test_an_order_of_another_business_or_none_is_not_found(shop, hub_b):
    order = take(shop.plaza, (shop.beer, 10))
    with pytest.raises(NotFound):
        run("sales_order.order.get", {"id": str(uuid.uuid7())})
    with use_hub(hub_b), pytest.raises(NotFound):
        run("sales_order.order.get", {"id": str(order.id)}, ctx_for(scope=B))


def test_an_employee_sees_the_orders(shop):
    take(shop.plaza, (shop.beer, 10))
    assert run("sales_order.order.list", {}, ctx_for("hub_employee")).total == 1
