"""Cancelling a table's order from its page (``online_order.public.cancel``), while nobody of the staff has decided it.

The phone names the order by the id the send answered, with its table's code, as it reads its orders: only a pending
order of that code's table is cancelled. The staff's list, Tables and the phone see it at once as the event of the
cancellation re-runs them. An order already accepted, rejected or cancelled stays as it is, and whoever comes second
(the customer or the staff) is told it is decided. A code that opens no table's page, another table's order and too
many cancellations in a row cancel nothing.
"""

import uuid

import pytest
from live.errors import Conflict, NotFound
from live.live_registry import live_registry

from apps.online_order import services
from apps.online_order.events import ORDER_CANCELLED
from apps.online_order.models import Order, TableCode
from apps.table.models import TableSession
from base.tenancy.context import use_hub
from base.tests.test_public_door import door
from base.throttle import RateLimited

from .conftest import HOST, HUB_DB, B, dish, employee, events, make_table, make_zone, regenerate, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

CANCEL = "online_order.public.cancel"


def cancel(code: str, order_id):
    return run(CANCEL, {"code": code, "id": str(order_id)}, visitor())


def decide(action: str, order_id):
    return run(f"online_order.order.{action}", {"id": str(order_id)}, employee())


def table_of(code: str):
    return TableCode.objects.get(code=code).table_id


def test_the_phone_cancels_its_pending_order_and_nobody_waits_for_it_any_more(table_code, dishes):
    sent = send(table_code, dish(dishes["croquettes"], 2))
    assert run("table.table.get", {"id": str(table_of(table_code))}, employee()).status == "occupied"
    cancelled = cancel(table_code, sent.id)
    order = Order.objects.get()
    assert (cancelled.id, cancelled.status) == (sent.id, "cancelled")
    assert (order.status, order.decided_by, order.decided_at is not None) == ("cancelled", "", True)
    assert events(ORDER_CANCELLED) == [
        {"order_id": str(sent.id), "table_id": str(table_of(table_code)), "total": 1500}
    ]
    assert run("online_order.order.list", {}, employee()).rows == []
    assert run("online_order.order.waiting_tables", {}, employee()).table_ids == []
    assert run("table.table.get", {"id": str(table_of(table_code))}, employee()).status == "available"
    read = run("online_order.public.orders", {"code": table_code, "ids": [str(sent.id)]}, visitor()).orders
    assert [(one.id, one.status) for one in read] == [(sent.id, "cancelled")]
    assert run("online_order.order.get", {"id": str(sent.id)}, employee()).status == "cancelled"


@pytest.mark.parametrize("action", ["accept", "reject"])
def test_an_order_the_staff_decided_first_is_not_cancelled(table_code, dishes, action):
    sent = send(table_code, dish(dishes["cola"]))
    decide(action, sent.id)
    with pytest.raises(Conflict) as decided:
        cancel(table_code, sent.id)
    assert decided.value.code == "online_order.order_decided"
    assert Order.objects.get().status == f"{action}ed"
    assert events(ORDER_CANCELLED) == []


def test_an_order_that_went_straight_into_the_check_or_one_already_cancelled_stays_as_it_is(table_code, dishes):
    decide("accept", send(table_code, dish(dishes["cola"])).id)
    straight = send(table_code, dish(dishes["croquettes"]))
    with pytest.raises(Conflict) as decided:
        cancel(table_code, straight.id)
    assert (decided.value.code, Order.objects.get(pk=straight.id).status) == ("online_order.order_decided", "accepted")
    TableSession.objects.update(status="closed")
    waiting = send(table_code, dish(dishes["cola"]))
    cancel(table_code, waiting.id)
    with pytest.raises(Conflict) as again:
        cancel(table_code, waiting.id)
    assert again.value.code == "online_order.order_decided"
    assert len(events(ORDER_CANCELLED)) == 1


@pytest.mark.parametrize("action", ["accept", "reject"])
def test_the_staff_is_told_a_cancelled_order_is_decided_and_nothing_opens(table_code, dishes, action):
    sent = send(table_code, dish(dishes["cola"]))
    cancel(table_code, sent.id)
    with pytest.raises(Conflict) as decided:
        decide(action, sent.id)
    assert decided.value.code == "online_order.order_decided"
    assert (Order.objects.get().status, TableSession.objects.count()) == ("cancelled", 0)


def test_another_table_s_order_or_an_unknown_one_is_not_found(table_code, dishes):
    other = regenerate(make_table("5", make_zone("Garden")))
    theirs = send(other, dish(dishes["cola"]))
    for order_id in (theirs.id, uuid.uuid4()):
        with pytest.raises(NotFound) as unknown:
            cancel(table_code, order_id)
        assert unknown.value.code == "online_order.order_not_found"
    assert Order.objects.get().status == "pending"


def test_a_code_that_opens_no_table_s_page_cancels_nothing_and_the_table_s_new_one_does(client, table_code, dishes, hub_b):
    sent = send(table_code, dish(dishes["cola"]))
    new = run("online_order.qr_code.regenerate", {"id": str(table_of(table_code))}).code
    with pytest.raises(NotFound) as gone:
        cancel(table_code, sent.id)
    assert gone.value.code == "online_order.qr_not_active"
    with use_hub(hub_b):
        theirs = regenerate(make_table("4"), scope=B)
    refused = door(client, CANCEL, {"code": theirs, "id": str(sent.id)})
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "online_order.qr_not_active")
    other_host = door(client, CANCEL, {"code": new, "id": str(sent.id)}, host=HOST, slug=B.key)
    assert other_host.status_code == 404
    assert Order.objects.get().status == "pending"
    done = door(client, CANCEL, {"code": new, "id": str(sent.id)})
    assert (done.status_code, done.json()["status"]) == (200, "cancelled")


def test_too_many_cancellations_from_one_table_or_in_the_business_are_refused(monkeypatch, table_code, dishes):
    other = regenerate(make_table("5"))
    mine = [send(table_code, dish(dishes["cola"])).id for _ in range(3)]
    theirs = [send(other, dish(dishes["cola"])).id for _ in range(2)]
    # Counted apart from the sends: five orders sent, and still two cancellations of a table and three in the business.
    monkeypatch.setattr(services, "TABLE_LIMIT", 2)
    monkeypatch.setattr(services, "BUSINESS_LIMIT", 3)
    cancel(table_code, mine[0])
    cancel(table_code, mine[1])
    with pytest.raises(RateLimited) as table_full:
        cancel(table_code, mine[2])
    cancel(other, theirs[0])
    with pytest.raises(RateLimited) as business_full:
        cancel(other, theirs[1])
    assert (table_full.value.code, table_full.value.status) == ("base.rate_limited", 429)
    assert str(table_full.value.message) == str(business_full.value.message) == str(services.TOO_MANY_ORDERS)
    assert sorted(Order.objects.values_list("status", flat=True)) == ["cancelled"] * 3 + ["pending"] * 2


def test_cancelling_reads_only_the_table_and_runs_no_other_write(table_code, dishes, spy_operations):
    sent = send(table_code, dish(dishes["cola"]))
    called = spy_operations()
    cancel(table_code, sent.id)
    # Tables asks, as the business, for the tables with an order that waits while it reads the table.
    assert called == [(CANCEL, "command"), ("table.table.get", "query"), ("online_order.order.waiting_tables", "query")]


def test_the_staff_s_lists_tables_and_automations_follow_a_cancellation_live():
    for name in ("online_order.order.list", "online_order.order.count_pending", "table.table.list"):
        assert ORDER_CANCELLED in live_registry.subscribable[name]
