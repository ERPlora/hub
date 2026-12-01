"""What happens to a table's order: it goes straight into the table's open check, or it waits until somebody of the
staff accepts it (the table's check opens with it) or rejects it (nothing changes in the room).

Accepted or put straight in, its lines are Sales' own lines of the check, priced by Sales, and the whole round goes to
the kitchen with ``sale.order.fired``, what the waiter had left unsent included. A decided order stays decided; what
Tables or Sales refuse leaves the order waiting and the room as it was.
"""

import uuid

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import Operation

from apps.combo.tests.conftest import make_combo, make_group, make_option, make_product
from apps.modifier.tests.conftest import group as modifier_group
from apps.modifier.tests.conftest import link as modifier_link
from apps.modifier.tests.conftest import option as modifier_option
from apps.online_order import services
from apps.online_order.models import Order, TableCode
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, make_table, regenerate, run, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

EMPLOYEE = "hub_employee"


def employee(scope=A):
    return ctx_for(EMPLOYEE, scope)


def send(code: str, *lines: dict):
    return run("online_order.public.send", {"code": code, "lines": list(lines)}, visitor())


def dish(product, quantity: int = 1, **more) -> dict:
    return {"product_id": str(product.id), "quantity": quantity, **more}


def accept(order_id, ctx=None):
    return run("online_order.order.accept", {"id": str(order_id)}, ctx or employee())


def reject(order_id, ctx=None):
    return run("online_order.order.reject", {"id": str(order_id)}, ctx or employee())


def table_of(code: str):
    return TableCode.objects.get(code=code).table_id


def seat(table_id):
    return run("table.session.open", {"table_id": str(table_id)}, employee())


def open_check(table_id) -> Check | None:
    session = TableSession.objects.filter(table_id=table_id, status="open").first()
    return Check.objects.get(pk=session.order_id) if session else None


def lines_of(check: Check) -> list[tuple]:
    return [
        (line.name, int(line.quantity), line.notes, line.round_no, line.fired_at is not None)
        for line in check.lines.order_by("position")
    ]


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


@pytest.fixture
def aioli(dishes):
    modifier_group("Sauces", min_choices=0, max_choices=2)
    sauce = modifier_option("Sauces", "Aioli", price_delta=50)
    modifier_link("Sauces", product_id=str(dishes["croquettes"].id))
    return sauce


@pytest.fixture
def menu_of_the_day():
    combo = make_combo("Menu of the day", price=1350)
    starters = make_group(combo, "Starters", min_choices=1, max_choices=1)
    mains = make_group(combo, "Mains", min_choices=1, max_choices=1)
    lentils = make_option(starters, make_product("Lentils", price=700, sku="LENT", show_on_website=False))
    hake = make_option(mains, make_product("Hake", price=1400, sku="HAKE", show_on_website=False), price_delta=200)
    return combo, lentils, hake


def test_a_table_without_an_open_check_waits(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    assert (sent.status, Order.objects.get().status) == ("pending", "pending")
    assert open_check(table_of(table_code)) is None
    assert events("online_order.order.accepted") == []


def test_accepting_opens_the_table_s_check_with_its_lines_and_fires_them(table_code, dishes, aioli, menu_of_the_day):
    combo, lentils, hake = menu_of_the_day
    sent = send(
        table_code,
        dish(dishes["croquettes"], 2, option_ids=[str(aioli.id)], notes="No salt"),
        {"combo_id": str(combo.id), "choices": [{"option_id": str(lentils.id)}, {"option_id": str(hake.id)}]},
    )
    OutboxEvent.objects.all().delete()
    accepted = accept(sent.id)
    order = Order.objects.get()
    check = open_check(table_of(table_code))
    assert (accepted.id, accepted.status) == (order.id, "accepted")
    assert (order.status, order.decided_by, order.decided_at is not None) == ("accepted", "tester", True)
    assert lines_of(check) == [("Croquettes", 2, "No salt", 1, True), ("Menu of the day", 1, "", 1, True)]
    assert check.lines.get(name="Croquettes").unit_price == 750 + 50
    [fired] = events("sale.order.fired")
    assert (fired["order_id"], fired["channel"], fired["round_no"]) == (str(check.id), "dine_in", 1)
    assert [(item["product_name"], item["notes"]) for item in fired["items"]] == [
        ("Croquettes", "No salt"),
        ("Menu of the day", ""),
    ]
    assert [dish["product_name"] for dish in fired["items"][1]["components"]] == ["Lentils", "Hake"]
    assert events("online_order.order.accepted") == [
        {"order_id": str(order.id), "table_id": str(order.table_id), "sale_order_id": str(check.id), "total": order.total}
    ]


def test_a_table_with_an_open_check_takes_the_order_straight_in_with_what_the_waiter_left_unsent(table_code, dishes):
    table_id = table_of(table_code)
    check_id = seat(table_id).order_id
    run("sale.order.add_line", {"order_id": str(check_id), "product_id": str(dishes["croquettes"].id)}, employee())
    OutboxEvent.objects.all().delete()
    sent = send(table_code, dish(dishes["cola"], 2))
    order = Order.objects.get()
    assert (sent.status, order.status, order.decided_by, order.decided_at is not None) == (
        "accepted",
        "accepted",
        "",
        True,
    )
    assert lines_of(Check.objects.get(pk=check_id)) == [("Croquettes", 1, "", 1, True), ("Cola", 2, "", 1, True)]
    [fired] = events("sale.order.fired")
    assert [item["product_name"] for item in fired["items"]] == ["Croquettes", "Cola"]
    assert [payload["order_id"] for payload in events("online_order.order.sent")] == [str(order.id)]
    assert events("online_order.order.accepted") == [
        {"order_id": str(order.id), "table_id": str(table_id), "sale_order_id": str(check_id), "total": 500}
    ]


def test_putting_it_straight_in_writes_sales_lines_with_no_more_than_it_needs(monkeypatch, table_code, dishes):
    check_id = seat(table_of(table_code)).order_id
    held = {}
    real = Operation.__call__

    def spy(self, ctx, data):
        held.setdefault(self.name, frozenset(ctx.permissions))
        return real(self, ctx, data)

    monkeypatch.setattr(Operation, "__call__", spy)
    send(table_code, dish(dishes["cola"]))
    assert services.CHECK_WRITES == {"sale.add_sale"}
    assert held["sale.order.add_line"] == held["sale.order.fire"] == frozenset(
        {"online_order.public"} | services.ORDER_READS | services.CHECK_WRITES
    )
    assert Check.objects.get(pk=check_id).lines.count() == 1


@pytest.mark.parametrize("ends", ["sale.order.void", "table.session.close"])
def test_once_the_check_is_voided_or_closed_the_next_order_waits_again(table_code, dishes, ends):
    seated = seat(table_of(table_code))
    check_id = seated.order_id
    if ends == "sale.order.void":
        run(ends, {"order_id": str(check_id)}, ctx_for("hub_manager"))
    else:
        run(ends, {"id": str(seated.id)}, employee())
    sent = send(table_code, dish(dishes["cola"]))
    assert (sent.status, Check.objects.get(pk=check_id).lines.count()) == ("pending", 0)


def test_rejecting_leaves_the_room_as_it_was(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    OutboxEvent.objects.all().delete()
    rejected = reject(sent.id)
    order = Order.objects.get()
    assert (rejected.status, order.status, order.decided_by, order.decided_at is not None) == (
        "rejected",
        "rejected",
        "tester",
        True,
    )
    assert (open_check(order.table_id), Check.objects.count()) == (None, 0)
    assert events("online_order.order.rejected") == [
        {"order_id": str(order.id), "table_id": str(order.table_id), "total": 250}
    ]
    assert events("sale.order.fired") == []


@pytest.mark.parametrize(("first", "then"), [(accept, accept), (accept, reject), (reject, accept), (reject, reject)])
def test_a_decided_order_stays_decided(table_code, dishes, first, then):
    sent = send(table_code, dish(dishes["cola"]))
    first(sent.id)
    status = Order.objects.get().status
    with pytest.raises(Conflict) as decided:
        then(sent.id)
    assert (decided.value.code, str(decided.value.message)) == ("online_order.order_decided", str(services.DECIDED))
    assert Order.objects.get().status == status
    assert Check.objects.count() == (1 if first is accept else 0)


def test_what_tables_refuses_leaves_the_order_waiting_and_the_room_as_it_was(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    run("table.table.update", {"id": str(table_of(table_code)), "blocked": True}, ctx_for())
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert refused.value.code == "table.table_not_available"
    assert (Order.objects.get().status, Check.objects.count(), TableSession.objects.count()) == ("pending", 0, 0)


def test_the_order_of_a_deleted_table_cannot_be_accepted_but_can_be_rejected(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    run("table.table.delete", {"id": str(table_of(table_code))}, ctx_for())
    with pytest.raises(NotFound):
        accept(sent.id)
    assert (Order.objects.get().status, Check.objects.count()) == ("pending", 0)
    assert reject(sent.id).status == "rejected"


def test_an_order_that_is_not_there_is_not_found():
    for decide in (accept, reject):
        with pytest.raises(NotFound) as missing:
            decide(uuid.uuid7())
        assert missing.value.code == "online_order.order_not_found"


def test_whoever_may_not_decide_on_orders_decides_nothing(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    # An employee's every permission, of Tables and Sales too, but the one to decide on the tables' orders.
    nobody = ctx_for(None, permissions=set(employee().permissions) - {"online_order.change_order"})
    for decide in (accept, reject):
        with pytest.raises(PermissionDenied):
            decide(sent.id, nobody)
    assert Order.objects.get().status == "pending"


def test_accepting_in_one_business_leaves_the_other_alone(table_code, dishes, hub_b):
    with use_hub(hub_b):
        code = regenerate(make_table("4"), scope=B)
        water = make_product("Water", price=150, sku="WAT")
        visitor_of_b = ctx_for(None, B, permissions={"online_order.public"})
        theirs = run("online_order.public.send", {"code": code, "lines": [dish(water)]}, visitor_of_b)
    with pytest.raises(NotFound):
        accept(theirs.id)
    with use_hub(hub_b):
        assert Order.objects.get().status == "pending"
        accept(theirs.id, employee(B))
        assert Order.objects.get().status == "accepted"
    assert Check.objects.count() == 0
