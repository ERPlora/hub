"""A table's code: one per table, unique across the business, with a UUIDv7 key. An order a table sends waits as
pending, each of its lines a dish or a set menu."""

import uuid

import pytest
from django.db import IntegrityError, transaction

from apps.online_order.models import Order, OrderLine, Settings, TableCode

from .conftest import HUB_DB

pytestmark = HUB_DB


def test_the_key_is_a_uuid7():
    code = TableCode.objects.create(table_id=uuid.uuid7(), code="abc")
    assert code.id.version == 7


def test_a_table_has_one_code():
    table_id = uuid.uuid7()
    TableCode.objects.create(table_id=table_id, code="first")
    with pytest.raises(IntegrityError), transaction.atomic():
        TableCode.objects.create(table_id=table_id, code="second")


def test_two_tables_never_share_a_code():
    TableCode.objects.create(table_id=uuid.uuid7(), code="same")
    with pytest.raises(IntegrityError), transaction.atomic():
        TableCode.objects.create(table_id=uuid.uuid7(), code="same")


def test_an_order_waits_as_pending_with_a_uuid7_key():
    order = Order.objects.create(table_id=uuid.uuid7(), total=750)
    assert (order.id.version, order.status) == (7, Order.Status.PENDING)


@pytest.mark.parametrize("named", [{}, {"product_id": uuid.uuid7(), "combo_id": uuid.uuid7()}])
def test_a_line_is_a_dish_or_a_set_menu_never_both_nor_neither(named):
    order = Order.objects.create(table_id=uuid.uuid7(), total=0)
    with pytest.raises(IntegrityError), transaction.atomic():
        OrderLine.objects.create(order=order, position=0, name="Croquettes", quantity=1, unit_price=750, **named)


def test_the_settings_are_one_row_at_most_and_come_off_from_the_factory():
    settings = Settings.objects.create()
    assert (settings.id.version, settings.auto_accept, settings.only_when_open) == (7, False, False)
    with pytest.raises(IntegrityError), transaction.atomic():
        Settings.objects.create()


@pytest.mark.parametrize(
    "fields",
    [
        {"channel": "dine_in"},
        {"channel": "takeaway", "table_id": uuid.uuid7(), "customer_id": uuid.uuid7(), "pickup_at": "2026-12-02T13:30Z"},
        {"channel": "takeaway", "pickup_at": "2026-12-02T13:30Z"},
        {"channel": "takeaway", "customer_id": uuid.uuid7()},
    ],
)
def test_a_table_s_order_has_its_table_and_a_pickup_order_its_customer_and_time_and_no_table(fields):
    with pytest.raises(IntegrityError), transaction.atomic():
        Order.objects.create(total=0, **fields)


def test_a_pickup_order_has_no_table():
    order = Order.objects.create(channel="takeaway", customer_id=uuid.uuid7(), pickup_at="2026-12-02T13:30Z", total=0)
    assert (order.table_id, order.status) == (None, Order.Status.PENDING)
