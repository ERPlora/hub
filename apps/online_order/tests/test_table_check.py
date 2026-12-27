"""The table's check on its page (ONLINE_ORDER-F06): with the table's check open, the page its QR opens shows the whole
check, as the till has it, whatever rang each line up (that phone, another phone at the table, the waiter at the till)
and with its total, also when the business does not take payments from the table. It says nothing of another table, of
another business or of more than the check's lines and its total."""

import pytest

from apps.sale.models.orders import Order
from base.tenancy.context import use_hub
from base.tests.test_public_door import door, turn_off

from .conftest import HUB_DB, B, ctx_for, dish, employee, make_table, regenerate, run, send, visitor
from .test_table_payment_lines import LINES

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a")]

#: What the page reads of the check, and of each of its lines: nothing more.
CHECK_FIELDS = {"payable", "reason", "order_id", "title", "version", "lines", "discount", "total", "currency"}
LINE_FIELDS = {"id", "name", "quantity", "unit", "modifiers", "components", "is_child", "amount"}


def check(code: str):
    return run("online_order.public.check", {"code": code}, visitor())


def accept(order) -> None:
    run("online_order.order.accept", {"id": str(order.id)}, employee())


def open_check(table, scope=None) -> str:
    """The id in Sales of the check open at ``table``."""
    read = run("table.table.get", {"id": str(table.id)}, employee(scope) if scope else employee())
    [seated] = read.checks
    return str(seated.order_id)


def rung_up(order_id: str, product, scope=None) -> None:
    """``product`` rung up by the waiter at the till on the check ``order_id``."""
    data = {"order_id": order_id, "product_id": str(product.id)}
    run("sale.order.add_line", data, employee(scope) if scope else employee())


def shown(said) -> list[tuple[str, int, int]]:
    return [(line.name, int(line.quantity), line.amount) for line in said.lines if not line.is_child]


def test_the_page_shows_what_each_phone_and_the_waiter_put_on_the_check_without_redsys(hub_a, dishes):
    turn_off(hub_a, "redsys")
    table = make_table("4")
    code = regenerate(table)
    accept(send(code, dish(dishes["croquettes"])))
    rung_up(open_check(table), dishes["cola"])
    # Another phone at the table: with the check open, its order goes straight in.
    send(code, dish(dishes["cola"], 2))
    said = check(code)
    assert shown(said) == [("Croquettes", 1, 750), ("Cola", 1, 250), ("Cola", 2, 500)]
    assert (said.total, said.discount, said.title, said.currency) == (1500, 0, "Table 4", "EUR")
    assert (said.payable, said.reason) == (False, "off")


@pytest.mark.parametrize("kind", LINES)
def test_whatever_the_till_put_in_it_is_shown_without_redsys(hub_a, table, code, kind):
    ring_up, expected = LINES[kind]
    turn_off(hub_a, "redsys")
    ring_up(seat(table))
    assert shown(check(code)) == [(name, 1, amount) for name, amount in expected]


def test_the_check_s_discount_is_shown_and_taken_off_its_total_without_redsys(hub_a, table, code, dishes):
    turn_off(hub_a, "redsys")
    check_id = seat(table)
    rung_up(check_id, dishes["croquettes"])
    rung_up(check_id, dishes["cola"])
    run("sale.order.set_discount", {"order_id": check_id, "discount_percent": "10"}, ctx_for("hub_manager"))
    said = check(code)
    assert (shown(said), said.discount, said.total) == ([("Croquettes", 1, 750), ("Cola", 1, 250)], 100, 900)


def test_a_check_split_in_two_at_the_table_is_shown_whole(hub_a, table, code, dishes):
    turn_off(hub_a, "redsys")
    first = seat(table)
    rung_up(first, dishes["croquettes"])
    rung_up(first, dishes["cola"])
    cola = Order.objects.get(pk=first).lines.get(name="Cola")
    [session] = run("table.session.by_order", {"order_id": first}, employee()).rows
    run("table.session.split", {"id": str(session.id), "line_ids": [str(cola.id)]}, employee())
    said = check(code)
    assert (sorted(shown(said)), said.total) == ([("Cola", 1, 250), ("Croquettes", 1, 750)], 1000)
    assert (said.payable, said.order_id, said.version) == (False, None, None)


def test_the_page_says_nothing_of_another_table_nor_more_than_the_check(client, hub_a, table, code, dishes):
    turn_off(hub_a, "redsys")
    rung_up(seat(table), dishes["croquettes"])
    rung_up(seat(make_table("7")), dishes["cola"])
    answered = door(client, "online_order.public.check", {"code": code})
    assert answered.status_code == 200
    body = answered.json()
    assert (set(body), [set(line) for line in body["lines"]]) == (CHECK_FIELDS, [LINE_FIELDS])
    assert ([line["name"] for line in body["lines"]], body["total"]) == (["Croquettes"], 750)


def test_the_same_table_of_another_business_is_never_on_the_page(hub_a, hub_b, table, code, dishes):
    turn_off(hub_a, "redsys")
    rung_up(seat(table), dishes["croquettes"])
    wine = {"name": "Their wine", "unit_price": 900, "tax_category_key": "restaurant.drink"}
    with use_hub(hub_b):
        theirs = run("table.session.open", {"table_id": str(make_table("4").id)}, employee(B)).order_id
        run("sale.order.add_open_line", {"order_id": str(theirs), **wine}, ctx_for(scope=B))
    said = check(code)
    assert (shown(said), said.total) == ([("Croquettes", 1, 750)], 750)


def test_a_table_without_an_open_check_shows_no_check(table, code, dishes):
    send(code, dish(dishes["cola"]))
    said = check(code)
    assert (said.reason, said.lines, said.total, said.order_id) == ("no_check", [], 0, None)


@pytest.fixture
def table():
    return make_table("4")


@pytest.fixture
def code(table) -> str:
    return regenerate(table)


def seat(table) -> str:
    """The table's check, opened by a waiter at the till; its id in Sales."""
    return str(run("table.session.open", {"table_id": str(table.id)}, employee()).order_id)
