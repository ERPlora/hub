"""A pickup order in Orders (ONLINE_ORDER-F10, for now): it waits with the customer's name and phone, read from their
card in Customers, and its pickup time, instead of a table. It is rejected as a table's order is; accepting it into a
takeaway check is not there yet, so it is refused and the order keeps waiting. Another business never sees it."""

import datetime as dt

import pytest
from django.utils import timezone
from live.errors import Conflict
from live.models import OutboxEvent

from apps.online_order.models import Order
from base.business import business_zone
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, dish, employee, run, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.fixture
def sent(monkeypatch, dishes):
    """A pickup order of Ana García's for 13:30, sent at noon with the business open all day."""
    noon = dt.datetime.combine(dt.date(2026, 12, 2), dt.time(12, 0), tzinfo=business_zone())
    monkeypatch.setattr(timezone, "now", lambda: noon)
    for weekday in range(7):
        run(
            "schedule.week.set_day",
            {"weekday": weekday, "is_closed": False, "intervals": [{"open_time": "00:00", "close_time": "00:00"}]},
            ctx_for("hub_owner"),
        )
    lines = [dish(dishes["cola"], 2)]
    details = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    order = run("online_order.public.send", {"lines": lines, "pickup": details}, visitor())
    return order, noon.replace(hour=13, minute=30)


def test_it_waits_with_its_customer_and_pickup_time_instead_of_a_table(sent):
    order, at = sent
    rows = run("online_order.order.list", {}, employee()).rows
    assert [(row.id, row.channel, row.table_id, row.number) for row in rows] == [(order.id, "takeaway", None, None)]
    assert (rows[0].customer_name, rows[0].customer_phone, rows[0].pickup_at) == ("Ana García", "+34600111222", at)
    assert run("online_order.order.count_pending", {}, employee()).count == 1
    one = run("online_order.order.get", {"id": str(order.id)}, employee())
    assert (one.label, one.status, one.customer_name) == ("Ana García", "pending", "Ana García")


def test_a_table_s_order_has_no_customer_nor_pickup_time(table_code, dishes):
    run("online_order.public.send", {"code": table_code, "lines": [dish(dishes["cola"])]}, visitor())
    row = run("online_order.order.list", {}, employee()).rows[0]
    assert (row.channel, row.customer_name, row.customer_phone, row.pickup_at) == ("dine_in", None, None, None)


def test_it_cannot_be_accepted_yet_and_keeps_waiting(sent):
    order, _ = sent
    with pytest.raises(Conflict) as refused:
        run("online_order.order.accept", {"id": str(order.id)}, employee())
    assert refused.value.code == "online_order.pickup_not_acceptable"
    assert Order.objects.get().status == "pending"


def test_it_is_rejected_and_its_event_names_no_table(sent):
    order, _ = sent
    OutboxEvent.objects.all().delete()
    decided = run("online_order.order.reject", {"id": str(order.id)}, employee())
    assert (decided.status, Order.objects.get().status) == ("rejected", "rejected")
    payloads = OutboxEvent.objects.filter(name="online_order.order.rejected").values_list("payload", flat=True)
    assert list(payloads) == [{"order_id": str(order.id), "table_id": None, "total": 500}]


def test_another_business_does_not_see_it(sent, hub_b):
    with use_hub(hub_b):
        assert run("online_order.order.list", {}, employee(B)).rows == []
