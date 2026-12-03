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
        {"channel": "delivery", "table_id": uuid.uuid7(), "customer_id": uuid.uuid7(), "pickup_at": "2026-12-02T13:30Z"},
        {"channel": "delivery", "pickup_at": "2026-12-02T13:30Z"},
        {"channel": "delivery", "customer_id": uuid.uuid7()},
    ],
)
def test_a_table_s_order_has_its_table_and_one_ordered_ahead_its_customer_and_time_and_no_table(fields):
    with pytest.raises(IntegrityError), transaction.atomic():
        Order.objects.create(total=0, **fields)


def test_a_pickup_order_has_no_table():
    order = Order.objects.create(channel="takeaway", customer_id=uuid.uuid7(), pickup_at="2026-12-02T13:30Z", total=0)
    assert (order.table_id, order.status) == (None, Order.Status.PENDING)


def test_a_delivery_order_keeps_where_it_goes_and_its_charge_and_may_lose_its_address():
    order = Order.objects.create(
        channel="delivery", customer_id=uuid.uuid7(), pickup_at="2026-12-02T13:30Z", total=1000,
        address="Calle Mayor 3", postal_code="28001", delivery_fee=250,
    )
    # Erasing the customer's personal data empties the address and keeps the rest.
    Order.objects.filter(pk=order.pk).update(address="", postal_code="")
    order.refresh_from_db()
    assert (order.table_id, order.address, order.postal_code, order.delivery_fee) == (None, "", "", 250)


def test_a_table_s_order_has_no_delivery_charge():
    order = Order.objects.create(table_id=uuid.uuid7(), total=750)
    assert (order.address, order.postal_code, order.delivery_fee) == ("", "", 0)
