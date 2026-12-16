"""The orders waiting for the staff (``online_order.order.list``) and how many of them are orders ahead
(``online_order.order.count_pending``, the bell's counter; a table's order is decided from its table in the POS): oldest
first, each with its table as the floor plan names it, its lines and its total. Decided orders leave the list; a deleted
table's order stays, so it can be rejected. Whoever may not see the orders reads nothing.
"""

import uuid

import pytest
from django.apps import apps
from live.errors import NotFound, PermissionDenied
from live.live_registry import live_registry

from apps.combo.tests.conftest import make_combo, make_group, make_option, make_product
from apps.modifier.tests.conftest import group as modifier_group
from apps.modifier.tests.conftest import link as modifier_link
from apps.modifier.tests.conftest import option as modifier_option
from apps.online_order import events
from apps.online_order.models import TableCode

from .conftest import HUB_DB, ctx_for, deliver, dish, employee, make_table, make_zone, regenerate, run, send, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

LIST, COUNT = "online_order.order.list", "online_order.order.count_pending"


def listed(ctx=None, **params):
    return run(LIST, params, ctx or employee())


def count(ctx=None) -> int:
    return run(COUNT, {}, ctx or employee()).count


def test_the_waiting_orders_oldest_first_with_their_table_lines_and_total(table_code, dishes):
    modifier_group("Sauces", min_choices=0, max_choices=2)
    aioli = modifier_option("Sauces", "Aioli", price_delta=50)
    modifier_link("Sauces", product_id=str(dishes["croquettes"].id))
    combo = make_combo("Menu of the day", price=1350)
    starters = make_group(combo, "Starters", min_choices=2, max_choices=2, allow_repeat=True)
    lentils = make_option(starters, make_product("Lentils", price=700, sku="LENT", show_on_website=False))
    first = send(
        table_code,
        dish(dishes["croquettes"], 2, option_ids=[str(aioli.id)], notes="No salt"),
        {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id), "quantity": 2}]},
    )
    second = send(regenerate(make_table("10")), dish(dishes["cola"]))
    page = listed()
    assert (page.total, page.limit, page.offset) == (2, 50, 0)
    assert [row.id for row in page.rows] == [first.id, second.id]
    row = page.rows[0]
    assert (row.table_id, row.table, row.number, row.zone_name) == (
        TableCode.objects.get(code=table_code).table_id,
        "4 (Terrace)",
        "4",
        "Terrace",
    )
    assert (row.total, row.created_at is not None) == (2 * 800 + 1350, True)
    assert [(line.name, line.quantity, line.picks, line.notes) for line in row.lines] == [
        ("Croquettes", 2, ["Aioli"], "No salt"),
        ("Menu of the day", 1, ["2× Lentils"], ""),
    ]
    assert (page.rows[1].table, page.rows[1].number, page.rows[1].zone_name) == ("10 (no zone)", "10", None)


def test_decided_orders_leave_the_list(table_code, dishes):
    accepted = send(table_code, dish(dishes["cola"]))
    rejected = send(table_code, dish(dishes["cola"]))
    waiting = send(table_code, dish(dishes["cola"]))
    run("online_order.order.accept", {"id": str(accepted.id)}, employee())
    run("online_order.order.reject", {"id": str(rejected.id)}, employee())
    assert [row.id for row in listed().rows] == [waiting.id]


def test_a_deleted_table_s_order_stays_to_be_rejected(table_code, dishes):
    send(table_code, dish(dishes["cola"]))
    run("table.table.delete", {"id": str(TableCode.objects.get().table_id)}, ctx_for())
    [row] = listed().rows
    assert (row.table, row.number, row.zone_name) == (None, None, None)


@pytest.mark.usefixtures("noon", "pickup_on", "delivery_on", "centre")
def test_the_count_leaves_out_the_tables_orders_which_the_list_still_shows(table_code, dishes):
    week()
    send(table_code, dish(dishes["cola"]))
    send(regenerate(make_table("10")), dish(dishes["cola"]))
    pickup = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    ahead = run("online_order.public.send", {"lines": [dish(dishes["cola"])], "pickup": pickup}, visitor())
    deliver(dish(dishes["croquettes"], 2))
    assert (listed().total, count()) == (4, 2)
    run("online_order.order.reject", {"id": str(ahead.id)}, employee())
    assert (listed().total, count()) == (3, 1)


def test_a_page_at_a_time(dishes):
    zone = make_zone("Room")
    sent = [send(regenerate(make_table(str(number), zone)), dish(dishes["cola"])).id for number in range(1, 4)]
    page = listed(limit=2, offset=1)
    assert ([row.id for row in page.rows], page.total) == (sent[1:], 3)


def test_whoever_may_not_see_the_orders_reads_nothing(table_code, dishes):
    send(table_code, dish(dishes["cola"]))
    nobody = ctx_for(None, permissions={"table.view_table"})
    for read in (lambda: listed(nobody), lambda: count(nobody)):
        with pytest.raises(PermissionDenied):
            read()


def test_the_list_and_the_count_follow_the_orders():
    assert live_registry.subscribable[COUNT] == [
        events.ORDER_SENT,
        events.ORDER_ACCEPTED,
        events.ORDER_REJECTED,
        events.ORDER_CANCELLED,
    ]
    assert live_registry.subscribable[LIST] == [
        events.ORDER_SENT,
        events.ORDER_ACCEPTED,
        events.ORDER_REJECTED,
        events.ORDER_CANCELLED,
        events.CUSTOMER_REASSIGNED,
        events.CUSTOMER_ERASED_IN,
        events.CUSTOMER_ERASED,
        "table.table.created",
        "table.table.updated",
        "table.table.deleted",
        "table.zone.created",
        "table.zone.updated",
        "table.zone.deleted",
    ]


def test_the_bell_counts_the_waiting_orders_for_whoever_may_see_them():
    [counter] = apps.get_app_config("online_order").bell
    assert (counter.key, counter.operation, counter.route, counter.permission, counter.severity) == (
        "to_accept",
        COUNT,
        "/online_order/orders",
        "online_order.view_order",
        "warning",
    )
    assert list(counter.refresh_on) == [
        events.ORDER_SENT,
        events.ORDER_ACCEPTED,
        events.ORDER_REJECTED,
        events.ORDER_CANCELLED,
    ]
    assert counter.title % {"count": 2} == "2 orders to accept"
    assert counter.body % {"count": 1} == "An order for pickup or delivery is waiting: accept it or reject it."
    assert counter.body % {"count": 2} == "Orders for pickup or delivery are waiting: accept them or reject them."


def test_one_order_by_its_id_named_as_its_table_whatever_its_state(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"], 2))
    run("online_order.order.reject", {"id": str(sent.id)}, employee())
    order = run("online_order.order.get", {"id": str(sent.id)}, employee())
    assert (order.id, order.status, order.label, order.total) == (sent.id, "rejected", "4 (Terrace)", 500)
    assert [(line.name, line.quantity) for line in order.lines] == [("Cola", 2)]
    run("table.table.delete", {"id": str(TableCode.objects.get().table_id)}, ctx_for())
    assert run("online_order.order.get", {"id": str(sent.id)}, employee()).label == "Deleted table"


def test_an_order_that_is_not_there_is_not_found():
    with pytest.raises(NotFound) as missing:
        run("online_order.order.get", {"id": str(uuid.uuid7())}, employee())
    assert missing.value.code == "online_order.order_not_found"
