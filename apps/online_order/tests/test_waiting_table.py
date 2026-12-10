"""The table an order waits at (ONLINE_ORDER-F05): the first order of a table without a check takes the table as it
arrives. It opens the table's check as an online order's, with no waiter and nothing on it, so the floor and the till
show the table taken at once; its lines go into that check and to the kitchen once somebody of the staff accepts it.
While one waits, the next order of that table waits too, so nothing reaches the kitchen before somebody accepts it.
Rejected, the order frees its table when the check it opened is still empty.
"""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.combo.tests.conftest import make_product
from apps.invoice.models import Invoice, InvoiceSeries
from apps.online_order import services
from apps.online_order.models import Order, TableCode
from apps.sale.models.numbering import SaleCounter
from apps.sale.models.orders import Order as Check
from apps.sale.models.sales import Sale
from apps.table.models import Hold, Table, TableSession
from apps.table.tests.conftest import make_hold
from base.tenancy.context import use_hub

from .conftest import HUB_DB, PUBLIC, B, ctx_for, delete_table, dish, employee, make_table, regenerate, run, send

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def table_of(code: str):
    return TableCode.objects.get(code=code).table_id


def status_of(table_id, scope=None) -> str:
    return run("table.table.get", {"id": str(table_id)}, employee(scope) if scope else employee()).status


def accept(order_id):
    return run("online_order.order.accept", {"id": str(order_id)}, employee())


def reject(order_id):
    return run("online_order.order.reject", {"id": str(order_id)}, employee())


def taken_check(table_id) -> Check:
    """The check of Sales the table's only open check holds."""
    return Check.objects.get(pk=TableSession.objects.get(table_id=table_id, status="open").order_id)


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


def test_a_waiting_order_takes_its_table_with_an_empty_check_and_sends_nothing_to_the_kitchen(table_code, dishes):
    sent = send(table_code, dish(dishes["croquettes"], 2))
    table_id = table_of(table_code)
    session = TableSession.objects.get(table_id=table_id, status="open")
    check = Check.objects.get(pk=session.order_id)
    assert (sent.status, Order.objects.get().status) == ("pending", "pending")
    assert status_of(table_id) == "occupied"
    assert (check.status, check.source, check.lines.count()) == ("open", "online", 0)
    # Nobody of the staff seated it: the floor plan names no waiter.
    assert (session.waiter_id, session.waiter_name) == ("", "")
    # Tables records the table taken in the same transaction: the floor and the till follow it live.
    assert [payload["table_id"] for payload in events("table.session.opened")] == [str(table_id)]
    assert events("sale.order.fired") == events("online_order.order.accepted") == []


def test_it_takes_the_table_with_no_more_than_seating_it(held_permissions, table_code, dishes):
    held = held_permissions()
    send(table_code, dish(dishes["cola"]))
    assert held["table.session.open"] == frozenset({PUBLIC} | services.ORDER_READS | services.SEAT_WRITES)
    assert "sale.order.add_line" not in held
    assert "sale.order.fire" not in held


def test_the_next_order_of_a_table_whose_order_waits_waits_too(table_code, dishes):
    send(table_code, dish(dishes["croquettes"]))
    sent = send(table_code, dish(dishes["cola"]))
    table_id = table_of(table_code)
    assert (sent.status, sorted(Order.objects.values_list("status", flat=True))) == ("pending", ["pending", "pending"])
    assert taken_check(table_id).lines.count() == 0
    assert events("sale.order.fired") == []


def test_accepting_it_puts_its_lines_into_the_check_it_took_and_sends_them(table_code, dishes):
    sent = send(table_code, dish(dishes["croquettes"], 2, notes="No salt"))
    table_id = table_of(table_code)
    check = taken_check(table_id)
    accepted = accept(sent.id)
    assert accepted.status == "accepted"
    assert TableSession.objects.filter(table_id=table_id).count() == 1
    assert [(line.name, int(line.quantity), line.notes, line.fired_at is not None) for line in check.lines.all()] == [
        ("Croquettes", 2, "No salt", True)
    ]
    assert [payload["sale_order_id"] for payload in events("online_order.order.accepted")] == [str(check.id)]
    assert status_of(table_id) == "occupied"


def test_accepting_the_first_leaves_the_next_waiting_and_its_lines_out_of_the_kitchen(table_code, dishes):
    first = send(table_code, dish(dishes["croquettes"]))
    second = send(table_code, dish(dishes["cola"]))
    accept(first.id)
    check = taken_check(table_of(table_code))
    assert Order.objects.get(pk=second.id).status == "pending"
    assert [line.name for line in check.lines.all()] == ["Croquettes"]
    accept(second.id)
    assert sorted(check.lines.values_list("name", flat=True)) == ["Cola", "Croquettes"]


def test_rejecting_it_frees_its_table(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    table_id = table_of(table_code)
    check = taken_check(table_id)
    assert reject(sent.id).status == "rejected"
    check.refresh_from_db()
    assert (status_of(table_id), check.status) == ("available", "voided")
    assert TableSession.objects.get(table_id=table_id).status == "closed"
    assert events("sale.order.fired") == []


def test_rejecting_it_keeps_the_table_once_the_staff_wrote_in_its_check(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    table_id = table_of(table_code)
    check = taken_check(table_id)
    run("sale.order.add_line", {"order_id": str(check.id), "product_id": str(dishes["croquettes"].id)}, employee())
    reject(sent.id)
    check.refresh_from_db()
    assert (status_of(table_id), check.status) == ("occupied", "open")
    assert [line.name for line in check.lines.all()] == ["Croquettes"]


def test_rejecting_one_of_two_keeps_the_table_until_nothing_of_it_waits(table_code, dishes):
    first = send(table_code, dish(dishes["croquettes"]))
    second = send(table_code, dish(dishes["cola"]))
    table_id = table_of(table_code)
    reject(first.id)
    assert status_of(table_id) == "occupied"
    reject(second.id)
    assert status_of(table_id) == "available"


def test_rejecting_leaves_a_check_the_till_opened_alone(table_code, dishes):
    # An order that waited before its table took it, and guests the till seated since: their check is not the order's.
    table_id = table_of(table_code)
    waiting = Order.objects.create(table_id=table_id, total=250)
    check_id = run("table.session.open", {"table_id": str(table_id)}, employee()).order_id
    reject(waiting.id)
    assert (status_of(table_id), Check.objects.get(pk=check_id).status) == ("occupied", "open")


def closing() -> object:
    """What closing the open cash session would give now, with its opening float counted."""
    return run("cash_register.session.closing_summary", {"closing_balance": 10000}, ctx_for())


def numbers_given() -> tuple:
    """The numbers the business has given: its sales' daily counters and its invoice series' current numbers."""
    sales = list(SaleCounter.objects.values_list("day", "last"))
    return sales, sorted(InvoiceSeries.objects.values_list("current_number", flat=True))


def test_the_check_a_rejected_order_opened_and_voided_is_no_sale_and_takes_no_number(table_code, dishes):
    run("cash_register.session.open", {"opening_balance": 10000}, ctx_for())
    before = numbers_given()
    sent = send(table_code, dish(dishes["cola"]))
    # While the order waits, the close warns that the table's check is still open: an order is still undecided.
    assert closing().pending.open_checks == 1
    reject(sent.id)
    after = closing()
    assert (after.expected_balance, after.difference, after.pending.open_checks) == (10000, 0, 0)
    # Reports reads the sales through sale.sale.list: there is none, and no ticket nor invoice was numbered.
    assert run("sale.sale.list", {}, employee()).total == 0
    assert (Sale.objects.count(), Invoice.objects.count(), numbers_given()) == (0, 0, before)


def reserved(code: str) -> Hold:
    """A booking of the table whose QR carries ``code`` that starts in ten minutes: it paints the table Reserved."""
    return make_hold(Table.objects.get(pk=table_of(code)), starts_in=10)


def test_a_reserved_table_stays_reserved_while_its_order_waits_and_once_it_is_rejected(table_code, dishes):
    hold = reserved(table_code)
    table_id = table_of(table_code)
    sent = send(table_code, dish(dishes["cola"]))
    hold.refresh_from_db()
    assert (sent.status, status_of(table_id), hold.status) == ("pending", "reserved", "held")
    assert TableSession.objects.count() == 0
    reject(sent.id)
    hold.refresh_from_db()
    assert (status_of(table_id), hold.status) == ("reserved", "held")


def test_accepting_the_order_of_a_reserved_table_seats_it_as_the_staff_does(table_code, dishes):
    hold = reserved(table_code)
    table_id = table_of(table_code)
    accept(send(table_code, dish(dishes["cola"])).id)
    hold.refresh_from_db()
    assert (status_of(table_id), hold.status) == ("occupied", "consumed")
    assert [(line.name, line.fired_at is not None) for line in taken_check(table_id).lines.all()] == [("Cola", True)]


def test_the_order_of_a_table_deleted_since_is_still_rejected(table_code, dishes):
    sent = send(table_code, dish(dishes["cola"]))
    delete_table(table_of(table_code))
    assert reject(sent.id).status == "rejected"


@pytest.mark.parametrize("automatically", [False, True])
def test_a_table_tables_will_not_seat_takes_no_order_and_says_why(table_code, dishes, automatically):
    # Accepted automatically or waiting, the send seats the table: a table out of service takes no order.
    run("online_order.settings.update", {"auto_accept": automatically})
    run("table.table.update", {"id": str(table_of(table_code)), "blocked": True}, ctx_for())
    with pytest.raises(Conflict) as refused:
        send(table_code, dish(dishes["cola"]))
    assert refused.value.code == "table.table_not_available"
    assert (Order.objects.count(), Check.objects.count(), TableSession.objects.count()) == (0, 0, 0)


def test_an_order_in_one_business_takes_no_table_of_the_other(table_code, dishes, hub_b):
    with use_hub(hub_b):
        theirs = make_table("4")
        regenerate(theirs, scope=B)
        make_product("Water", price=150, sku="WAT")
    send(table_code, dish(dishes["cola"]))
    assert status_of(table_of(table_code)) == "occupied"
    with use_hub(hub_b):
        assert (status_of(theirs.id, B), TableSession.objects.count(), Order.objects.count()) == ("available", 0, 0)
