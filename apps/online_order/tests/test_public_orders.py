"""The orders a phone sent from its table's page (``online_order.public.orders``), read again through base's public door
until the staff decides them.

The phone names the orders it sent by the ids the send answered, with its table's code: only those of that code's
table come back, newest first, each with what it asks for, its total, when it arrived and its status. Who decided it,
the other tables' orders and those of another business never do, and a code that opens no table's page reads nothing.
"""

import uuid

import pytest
from live.errors import NotFound
from pydantic import ValidationError

from apps.combo.tests.conftest import make_product
from apps.online_order.schemas import PublicOrdersIn
from base.tenancy.context import use_hub
from base.tests.test_public_door import door

from .conftest import HUB_DB, PUBLIC, B, ctx_for, dish, employee, make_table, make_zone, regenerate, run, send, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

ORDERS = "online_order.public.orders"


def orders(code: str, *ids) -> list:
    return run(ORDERS, {"code": code, "ids": [str(one) for one in ids]}, visitor()).orders


def decide(action: str, order_id) -> None:
    run(f"online_order.order.{action}", {"id": str(order_id)}, employee())


def test_the_phone_reads_what_it_sent_newest_first_with_its_lines_total_and_status(table_code, dishes):
    first = send(table_code, dish(dishes["croquettes"], 2, notes="No salt"))
    second = send(table_code, dish(dishes["cola"], 3))
    read = orders(table_code, first.id, second.id)
    assert [(one.id, one.status, one.total) for one in read] == [
        (second.id, "pending", 750),
        (first.id, "pending", 1500),
    ]
    assert [(line.name, line.quantity, line.picks, line.notes) for line in read[1].lines] == [
        ("Croquettes", 2, [], "No salt")
    ]
    assert read[0].created_at >= read[1].created_at


def test_its_status_follows_what_the_staff_decides(table_code, dishes):
    other = regenerate(make_table("5", make_zone("Garden")))
    accepted = send(table_code, dish(dishes["cola"]))
    rejected = send(other, dish(dishes["cola"]))
    decide("accept", accepted.id)
    decide("reject", rejected.id)
    # With the table's check open now, its next order goes straight in.
    straight = send(table_code, dish(dishes["croquettes"]))
    assert [(one.id, one.status) for one in orders(table_code, accepted.id, straight.id)] == [
        (straight.id, "accepted"),
        (accepted.id, "accepted"),
    ]
    assert [one.status for one in orders(other, rejected.id)] == ["rejected"]


def test_another_table_s_orders_and_unknown_ids_are_left_out(table_code, dishes):
    other = regenerate(make_table("5", make_zone("Garden")))
    own = send(table_code, dish(dishes["cola"]))
    theirs = send(other, dish(dishes["croquettes"]))
    assert [one.id for one in orders(table_code, own.id, theirs.id, uuid.uuid4())] == [own.id]
    assert orders(table_code, theirs.id) == []


def test_a_regenerated_unknown_or_deleted_table_s_code_reads_nothing(dishes):
    table = make_table("4", make_zone("Terrace"))
    old = regenerate(table)
    sent = send(old, dish(dishes["cola"]))
    new = regenerate(table)
    for code in (old, "not-a-code"):
        with pytest.raises(NotFound) as refused:
            orders(code, sent.id)
        assert refused.value.code == "online_order.qr_not_active"
    assert [one.id for one in orders(new, sent.id)] == [sent.id]
    run("table.table.delete", {"id": str(table.id)})
    with pytest.raises(NotFound) as gone:
        orders(new, sent.id)
    assert gone.value.code == "online_order.qr_not_active"


def test_an_order_of_another_business_is_never_read(client, hub_b, table_code, dishes):
    with use_hub(hub_b):
        theirs_code = regenerate(make_table("9", make_zone("Garden")), B)
        paella = make_product("Paella", price=1500, sku="PAE")
        theirs = run(
            "online_order.public.send",
            {"code": theirs_code, "lines": [dish(paella)]},
            ctx_for(None, B, permissions={PUBLIC}),
        )
    assert orders(table_code, theirs.id) == []
    refused = door(client, ORDERS, {"code": theirs_code, "ids": [str(theirs.id)]})
    assert (refused.status_code, refused.json()["error"]["code"]) == (404, "online_order.qr_not_active")
    assert "Paella" not in refused.content.decode()


def test_the_phone_reads_them_through_the_door_without_anything_of_the_staff(client, table_code, dishes):
    sent = send(table_code, dish(dishes["croquettes"], notes="No salt"))
    decide("reject", sent.id)
    read = door(client, ORDERS, {"code": table_code, "ids": [str(sent.id)]})
    assert read.status_code == 200
    (order,) = read.json()["orders"]
    assert set(order) == {"id", "status", "channel", "time", "lines", "total", "created_at"}
    assert (order["channel"], order["time"]) == ("dine_in", None)
    assert set(order["lines"][0]) == {"name", "quantity", "unit", "picks", "notes"}
    assert (order["id"], order["status"]) == (str(sent.id), "rejected")
    # Who decided it (the employee's id) and the table's own id stay with the staff.
    for internal in ("tester", "decided", "table_id", "Terrace"):
        assert internal not in read.content.decode()


def test_the_read_asks_tables_for_the_code_s_table_and_nothing_else(spy_operations, table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    called = spy_operations()
    orders(table_code, sent.id)
    # Tables, reading the table, asks which tables have an order that waits: it paints them Occupied.
    assert called == [(ORDERS, "query"), ("table.table.get", "query"), ("online_order.order.waiting_tables", "query")]


@pytest.mark.parametrize(
    "body",
    [
        {"code": "c", "ids": []},
        {"code": "c", "ids": [str(uuid.uuid4()) for _ in range(51)]},
        {"code": "c", "ids": [str(uuid.uuid4())], "table_id": str(uuid.uuid4())},
    ],
)
def test_nothing_or_too_many_ids_or_anything_else_is_refused(body):
    with pytest.raises(ValidationError):
        PublicOrdersIn.model_validate(body)
