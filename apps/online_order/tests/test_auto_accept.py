"""«Accept orders automatically» (ONLINE_ORDER-F07): every order goes into its table's check on its own, the first one of
a table without a check too, which it opens as an online order's with no waiter, and its round goes to the kitchen.

The send opens the table with no more than seating it and writing in its check; what Tables refuses writes nothing and
the customer reads its reason. Turned off, the first order of a table without a check waits again.
"""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.online_order import services
from apps.online_order.models import Order, TableCode
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession
from base.tenancy.context import use_hub

from .conftest import HUB_DB, B, ctx_for, dish, make_table, regenerate, run, send

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def accept_automatically(on: bool = True, scope=None):
    run("online_order.settings.update", {"auto_accept": on}, ctx_for(scope=scope) if scope else None)


def table_of(code: str):
    return TableCode.objects.get(code=code).table_id


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


def test_the_first_order_of_a_table_opens_its_check_on_its_own_and_goes_to_the_kitchen(table_code, dishes):
    accept_automatically()
    sent = send(table_code, dish(dishes["croquettes"], 2, notes="No salt"))
    order = Order.objects.get()
    session = TableSession.objects.get(table_id=table_of(table_code), status="open")
    check = Check.objects.get(pk=session.order_id)
    assert (sent.status, order.status, order.decided_by, order.decided_at is not None) == ("accepted", "accepted", "", True)
    assert (check.source, [(line.name, int(line.quantity), line.fired_at is not None) for line in check.lines.all()]) == (
        "online",
        [("Croquettes", 2, True)],
    )
    # Nobody of the staff seated it: the floor plan names no waiter.
    assert (session.waiter_id, session.waiter_name) == ("", "")
    [fired] = events("sale.order.fired")
    assert (fired["order_id"], fired["channel"]) == (str(check.id), "dine_in")
    assert events("online_order.order.accepted") == [
        {"order_id": str(order.id), "table_id": str(order.table_id), "sale_order_id": str(check.id), "total": 1500}
    ]


def test_its_rounds_reach_the_kitchen_with_no_waiter_and_no_internal_name(table_code, dishes):
    # Nobody of the staff writes them, the round that opens the check nor the next one: the kitchen's card names no
    # waiter, before the relay saves it (who added its lines) or after (who the round says sent it).
    accept_automatically()
    send(table_code, dish(dishes["croquettes"]))
    send(table_code, dish(dishes["cola"]))
    check = Check.objects.get()
    assert [fired["waiter"] for fired in events("sale.order.fired")] == ["", ""]
    assert sorted(check.lines.values_list("name", "created_by")) == [("Cola", ""), ("Croquettes", "")]


def test_the_next_order_goes_into_the_check_the_first_one_opened(table_code, dishes):
    accept_automatically()
    send(table_code, dish(dishes["croquettes"]))
    send(table_code, dish(dishes["cola"]))
    session = TableSession.objects.get()
    assert [line.name for line in Check.objects.get(pk=session.order_id).lines.order_by("position")] == [
        "Croquettes",
        "Cola",
    ]
    assert set(Order.objects.values_list("status", flat=True)) == {"accepted"}


def test_it_opens_the_table_with_no_more_than_seating_it_and_writing_in_its_check(held_permissions, table_code, dishes):
    accept_automatically()
    held = held_permissions()
    send(table_code, dish(dishes["cola"]))
    assert services.SEAT_WRITES == {"table.add_session", "sale.add_sale"}
    assert held["table.session.open"] == frozenset(
        {"online_order.public"} | services.ORDER_READS | services.SEAT_WRITES
    )


def test_what_tables_refuses_writes_nothing_and_says_why(table_code, dishes):
    accept_automatically()
    run("table.table.update", {"id": str(table_of(table_code)), "blocked": True}, ctx_for())
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]))
    assert refused.value.code == "table.table_not_available"
    assert (Order.objects.count(), Check.objects.count(), TableSession.objects.count()) == (0, 0, 0)


def test_turned_off_again_the_first_order_waits(table_code, dishes):
    accept_automatically()
    accept_automatically(False)
    assert send(table_code, dish(dishes["cola"])).status == "pending"
    # It takes its table with an empty check and waits: nothing goes into the check.
    assert [check.lines.count() for check in Check.objects.all()] == [0]


def test_another_business_accepting_automatically_leaves_this_one_waiting(table_code, dishes, hub_b):
    with use_hub(hub_b):
        accept_automatically(scope=B)
        regenerate(make_table("4"), scope=B)
    assert send(table_code, dish(dishes["cola"])).status == "pending"
