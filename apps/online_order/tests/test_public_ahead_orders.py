"""The delivery orders a phone sent from the order-ahead page (``online_order.public.orders`` without a code,
ONLINE_ORDER-F16), read again until the staff decides them, as the pickup ones are (ONLINE_ORDER-F11).

Each comes with its delivery time on the business's clock and its total with the delivery charge. Where it goes and who
ordered it stay with the staff: neither is in the answer, not even for whoever sent it, before or after the customer's
data is erased.
"""

import datetime as dt
import json
import uuid

import pytest

from apps.customer.models import Customer
from apps.online_order.models import Order
from base.tenancy.context import use_hub
from base.tests.test_public_door import door

from .conftest import ADDRESS, HUB_DB, ctx_for, deliver, dish, employee, run, send, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

ORDERS = "online_order.public.orders"
#: Who ordered it and where it goes, as ``delivery_details`` writes them.
PERSONAL = ("Ana", "600111222", ADDRESS, "Calle Mayor", "28001")


@pytest.fixture
def delivering(noon, delivery_on, centre):
    """Noon in business A, open all day and delivering to 28001 and 28002 for 2,50 €."""
    week()
    return noon


def orders(*ids, code: str | None = None) -> list:
    return run(ORDERS, {"ids": [str(one) for one in ids], **({"code": code} if code else {})}, visitor()).orders


def delivery_order(pickup_at="2026-12-02T12:30Z") -> Order:
    """An order for delivery, made straight on the model."""
    return Order.objects.create(channel="delivery", customer_id=uuid.uuid7(), pickup_at=pickup_at, total=1750)


def through_the_door(client, order_id) -> dict:
    read = door(client, ORDERS, {"ids": [str(order_id)]})
    assert read.status_code == 200
    (order,) = read.json()["orders"]
    return order


def told(order: dict, *words: str) -> list[str]:
    """Those of ``words`` the answer says anywhere but in the order's id, whose digits are random."""
    text = json.dumps({**order, "id": ""}, ensure_ascii=False)
    return [word for word in words if word in text]


def test_it_is_read_with_its_time_and_its_total_with_the_charge(delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    (order,) = orders(sent.id)
    assert (order.id, order.status, order.channel, order.time, order.total) == (
        sent.id,
        "pending",
        "delivery",
        "13:30",
        1500 + 250,
    )
    assert [(line.name, line.quantity) for line in order.lines] == [("Croquettes", 2)]


def test_the_time_is_the_one_on_the_business_s_clock(night_elsewhere):
    # Half past nine at night in Bogotá: already the next day in Madrid and in UTC.
    theirs = delivery_order(pickup_at="2026-12-03T02:30Z")
    assert [order.time for order in orders(theirs.id)] == ["21:30"]


@pytest.mark.parametrize(("action", "status"), [("accept", "accepted"), ("reject", "rejected")])
def test_its_status_follows_what_the_staff_decides(delivering, dishes, action, status):
    sent = deliver(dish(dishes["croquettes"], 2))
    run(f"online_order.order.{action}", {"id": str(sent.id)}, employee())
    assert [(order.id, order.status) for order in orders(sent.id)] == [(sent.id, status)]


def test_pickup_and_delivery_orders_come_together_newest_first_and_no_table_s(
    delivering, pickup_on, dishes, table_code, monkeypatch
):
    picked_up = run(
        "online_order.public.send",
        {"lines": [dish(dishes["cola"])], "pickup": {"name": "Ana García", "phone": "600111222", "time": "14:00"}},
        visitor(),
    )
    monkeypatch.setattr("django.utils.timezone.now", lambda: delivering + dt.timedelta(minutes=1))
    delivered = deliver(dish(dishes["croquettes"], 2))
    at_table = send(table_code, dish(dishes["cola"]))
    ids = (picked_up.id, at_table.id, delivered.id)
    assert [(order.id, order.channel, order.time) for order in orders(*ids)] == [
        (delivered.id, "delivery", "13:30"),
        (picked_up.id, "takeaway", "14:00"),
    ]
    assert [(order.id, order.channel, order.time) for order in orders(*ids, code=table_code)] == [
        (at_table.id, "dine_in", None)
    ]


def test_only_the_ids_the_phone_sent_come_back(delivering, dishes):
    own = deliver(dish(dishes["croquettes"], 2))
    deliver(dish(dishes["croquettes"], 2), name="Luis Gil", phone="600333444", address="Calle Menor 1")
    assert [order.id for order in orders(own.id)] == [own.id]


def test_the_door_says_neither_who_ordered_it_nor_where_it_goes_nor_who_decided(client, delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    run("online_order.order.reject", {"id": str(sent.id)}, employee())
    order = through_the_door(client, sent.id)
    assert set(order) == {"id", "status", "channel", "time", "lines", "total", "created_at"}
    assert told(order, *PERSONAL, "tester", "decided", "customer") == []


def test_erased_the_customer_s_order_says_the_same_and_nothing_of_theirs(client, delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    before = through_the_door(client, sent.id)
    run("customer.customer.erase", {"id": str(Order.objects.get().customer_id)}, ctx_for("hub_owner"))
    # What the order keeps once its customer's data is erased.
    Order.objects.update(address="", postal_code="")
    after = through_the_door(client, sent.id)
    assert after == before
    assert told(after, *PERSONAL) == []


def test_a_deleted_card_s_order_is_still_read(client, delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    run("customer.customer.delete", {"id": str(Customer.objects.get().id)}, ctx_for("hub_owner"))
    order = through_the_door(client, sent.id)
    assert (order["status"], order["time"]) == ("pending", "13:30")
    assert told(order, *PERSONAL) == []


def test_turned_off_what_was_sent_is_still_read(delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    run("online_order.settings.update", {"delivery_orders": False})
    assert [order.id for order in orders(sent.id)] == [sent.id]


def test_an_order_of_another_business_is_never_read(client, hub_b):
    with use_hub(hub_b):
        theirs = delivery_order()
    assert orders(theirs.id) == []
    read = door(client, ORDERS, {"ids": [str(theirs.id)]})
    assert (read.status_code, read.json()["orders"]) == (200, [])


def test_the_read_asks_no_other_app(spy_operations, delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    called = spy_operations()
    orders(sent.id)
    assert called == [(ORDERS, "query")]
