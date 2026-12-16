"""The tables with an order from their QR that waits (ONLINE_ORDER-F05). Tables reads them, by the name of the
operation, while it computes a table's status: such a table is Occupied while its order waits, whether it was free or
reserved, with nothing written in Tables, and it is back to what it was once the order is rejected. The order opens
no check until somebody accepts it.
"""

import pytest
from live.errors import PermissionDenied
from live.live_registry import live_registry
from live.operations import get as operation

from apps.online_order.models import TableCode
from apps.table.models import Hold, Table, TableSession
from apps.table.tests.conftest import make_hold
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, dish, employee, make_table, make_zone, regenerate, run, send, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

WAITING = "online_order.order.waiting_tables"


def table_of(code: str):
    return TableCode.objects.get(code=code).table_id


def status_of(table_id, scope=None) -> str:
    return run("table.table.get", {"id": str(table_id)}, employee(scope) if scope else employee()).status


def decide(action: str, order_id) -> None:
    run(f"online_order.order.{action}", {"id": str(order_id)}, employee())


def reserved(code: str) -> Hold:
    """A booking of the table whose QR carries ``code`` that starts in ten minutes: it paints the table Reserved."""
    return make_hold(Table.objects.get(pk=table_of(code)), starts_in=10)


def test_it_names_once_each_table_whose_order_waits(table_code, dishes):
    other = regenerate(make_table("5"))
    send(table_code, dish(dishes["cola"]))
    send(table_code, dish(dishes["croquettes"]))
    decide("accept", send(other, dish(dishes["cola"])).id)
    assert run(WAITING, {}, employee()).table_ids == [table_of(table_code)]


@pytest.mark.usefixtures("pickup_on", "noon")
def test_an_order_ahead_or_a_decided_one_names_no_table(table_code, dishes):
    week()
    line = {"product_id": str(dishes["cola"].id), "quantity": 1}
    pickup = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    run("online_order.public.send", {"lines": [line], "pickup": pickup}, visitor())
    decide("reject", send(table_code, dish(dishes["cola"])).id)
    assert run(WAITING, {}, employee()).table_ids == []


def test_whoever_may_not_see_the_orders_reads_no_table(table_code, dishes):
    send(table_code, dish(dishes["cola"]))
    with pytest.raises(PermissionDenied):
        run(WAITING, {}, ctx_for(None, permissions={"table.view_table"}))


def test_a_free_table_whose_order_waits_is_occupied_and_free_again_once_rejected(table_code, dishes):
    table_id = table_of(table_code)
    sent = send(table_code, dish(dishes["cola"]))
    assert (status_of(table_id), TableSession.objects.count()) == ("occupied", 0)
    decide("reject", sent.id)
    assert status_of(table_id) == "available"


def test_a_reserved_table_whose_order_waits_is_occupied_and_reserved_again_once_rejected(table_code, dishes):
    hold = reserved(table_code)
    table_id = table_of(table_code)
    assert status_of(table_id) == "reserved"
    sent = send(table_code, dish(dishes["cola"]))
    assert status_of(table_id) == "occupied"
    decide("reject", sent.id)
    hold.refresh_from_db()
    assert (status_of(table_id), hold.status) == ("reserved", "held")


def test_a_table_whose_booking_goes_while_its_order_waits_stays_occupied(table_code, dishes):
    hold = reserved(table_code)
    sent = send(table_code, dish(dishes["cola"]))
    hold.status = Hold.Status.RELEASED
    hold.save(update_fields=["status"])
    assert status_of(table_of(table_code)) == "occupied"
    decide("accept", sent.id)
    assert status_of(table_of(table_code)) == "occupied"


def test_the_floor_lists_it_among_the_occupied_and_its_zone_counts_it_taken(dishes):
    zone = make_zone("Patio")
    waiting, free = make_table("1", zone), make_table("2", zone)
    send(regenerate(waiting), dish(dishes["cola"]))
    occupied = run("table.table.list", {"status": "occupied"}, employee()).rows
    [patio] = [row for row in run("table.zone.list", {}, employee()).rows if row.id == zone.id]
    assert [row.id for row in occupied] == [waiting.id]
    assert (patio.table_count, patio.available_count, status_of(free.id)) == (2, 1, "available")


def test_an_order_in_one_business_takes_no_table_of_the_other(table_code, dishes, hub_b):
    with use_hub(hub_b):
        theirs = make_table("4")
    send(table_code, dish(dishes["cola"]))
    assert status_of(table_of(table_code)) == "occupied"
    with use_hub(hub_b):
        assert status_of(theirs.id, B) == "available"


def test_the_floor_and_its_zones_are_read_again_when_an_order_arrives_is_decided_or_is_cancelled():
    decided = {
        "online_order.order.sent",
        "online_order.order.accepted",
        "online_order.order.rejected",
        "online_order.order.cancelled",
    }
    for query in ("table.table.list", "table.table.get", "table.zone.list"):
        assert decided <= set(live_registry.subscribable[query]), query
    assert operation(WAITING).kind == "query"
