"""Real sessions in threads, real row locks: an order sent while the table's QR is being regenerated, and orders of one
table decided at once.

The send holds the row of the table's code until it commits, so a regeneration that has already changed the code makes
the send wait, and the old code then opens nothing: no order is ever saved for a QR that no longer works. Accepting and
rejecting hold the same row and then the order's: two orders of a table without a check accepted at once open one
check, and one order decided by two people at once is decided once, also when its table has no code row any more. The
same attempt sent twice at once, from a table or ahead, saves one order: the second waits for the first's and gets it.
"""

import pytest

from apps.customer.models import Customer
from apps.customer.tests.conftest import writes
from apps.online_order.models import Order, TableCode
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, ctx_for, employee, make_table, regenerate, run, visitor, week

__all__ = ["plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("plan_with_room", "spa_manifest")]


def test_an_order_sent_while_its_qr_is_regenerated_waits_and_writes_nothing(dishes):
    table = make_table("4")
    old = regenerate(table)

    def send_with_the_old_code():
        line = {"product_id": str(dishes["cola"].id)}
        return run("online_order.public.send", {"code": old, "lines": [line]}, visitor())

    with meanwhile(writes("online_order_tablecode"), send_with_the_old_code) as sent:
        regenerate(table)
    assert getattr(sent[0], "code", sent[0]) == "online_order.qr_not_active"
    assert (Order.objects.count(), TableCode.objects.filter(code=old).exists()) == (0, False)


def sent_from(code: str, dishes):
    """The id of the order of a cola the phone of the table whose QR carries ``code`` sends."""
    return run("online_order.public.send", {"code": code, "lines": [{"product_id": str(dishes["cola"].id)}]}, visitor()).id


def waiting_orders(dishes, how_many: int) -> list:
    code = regenerate(make_table("4"))
    return [sent_from(code, dishes) for _ in range(how_many)]


def decide(name: str, order_id):
    return lambda: run(name, {"id": str(order_id)}, ctx_for("hub_employee"))


def decided_once(first, second, status: str, sessions: int) -> None:
    """``first`` decides the order while ``second`` waits for its row: ``second`` is told it is decided, and the order
    stays as ``first`` left it, with ``sessions`` checks opened."""
    with meanwhile(writes("online_order_order"), second) as other:
        first()
    assert getattr(other[0], "code", other[0]) == "online_order.order_decided"
    assert (Order.objects.get().status, TableSession.objects.count()) == (status, sessions)


def both_in_one_check(other) -> None:
    """The order that waited went in too: both accepted, in the one check opened, with the lines of both."""
    assert getattr(other[0], "status", other[0]) == "accepted"
    assert set(Order.objects.values_list("status", flat=True)) == {"accepted"}
    [session] = TableSession.objects.all()
    assert Check.objects.get(pk=session.order_id).lines.count() == 2


def test_two_orders_of_a_table_without_a_check_accepted_at_once_open_one_check(dishes):
    first, second = waiting_orders(dishes, 2)
    with meanwhile(writes("table_tablesession"), decide("online_order.order.accept", second)) as other:
        decide("online_order.order.accept", first)()
    both_in_one_check(other)


def test_an_order_decided_by_two_people_at_once_is_decided_once(dishes):
    [order_id] = waiting_orders(dishes, 1)
    decided_once(decide("online_order.order.accept", order_id), decide("online_order.order.reject", order_id), "accepted", 1)


def test_an_order_whose_table_code_is_gone_is_still_decided_once(dishes):
    """The order's own row decides when its table has no code row to hold (an order brought back with the business's
    history, whose codes stay outside it)."""
    [order_id] = waiting_orders(dishes, 1)
    TableCode.objects.all().delete()
    with meanwhile(writes("online_order_order"), decide("online_order.order.reject", order_id)) as other:
        decide("online_order.order.reject", order_id)()
    assert getattr(other[0], "code", other[0]) == "online_order.order_decided"
    assert Order.objects.get().status == "rejected"


def test_two_orders_of_a_table_without_a_check_sent_at_once_open_one_check_when_accepted_automatically(dishes):
    run("online_order.settings.update", {"auto_accept": True}, ctx_for())
    code = regenerate(make_table("4"))
    line = {"product_id": str(dishes["cola"].id)}

    def send():
        return run("online_order.public.send", {"code": code, "lines": [line]}, visitor())

    with meanwhile(writes("table_tablesession"), send) as other:
        send()
    both_in_one_check(other)


def cancel(code: str, order_id):
    return lambda: run("online_order.public.cancel", {"code": code, "id": str(order_id)}, visitor())


def test_an_order_its_customer_cancels_while_the_staff_accepts_it_is_accepted_once(dishes):
    code = regenerate(make_table("4"))
    order_id = sent_from(code, dishes)
    decided_once(decide("online_order.order.accept", order_id), cancel(code, order_id), "accepted", 1)


def test_an_order_the_staff_accepts_while_its_customer_cancels_it_is_cancelled_once(dishes):
    code = regenerate(make_table("4"))
    order_id = sent_from(code, dishes)
    decided_once(cancel(code, order_id), decide("online_order.order.accept", order_id), "cancelled", 0)


def test_an_order_cancelled_with_its_qr_while_it_is_regenerated_waits_and_cancels_nothing(dishes):
    code = regenerate(make_table("4"))
    order_id = sent_from(code, dishes)
    table_id = TableCode.objects.get(code=code).table_id
    with meanwhile(writes("online_order_tablecode"), cancel(code, order_id)) as other:
        run("online_order.qr_code.regenerate", {"id": str(table_id)}, ctx_for())
    assert getattr(other[0], "code", other[0]) == "online_order.qr_not_active"
    assert Order.objects.get().status == "pending"


def the_same_attempt_twice_at_once(body: dict):
    """What the first of two sends of ``body`` with one attempt's key answers, and what the second, sent meanwhile."""
    def send():
        return run("online_order.public.send", {**body, "attempt_key": "order-0190c5a0-0002"}, visitor())

    with meanwhile(writes("online_order_order"), send) as other:
        first = send()
    return first, other[0]


def test_the_same_attempt_sent_twice_at_once_into_a_table_s_check_goes_into_it_once(dishes):
    table = make_table("4")
    code = regenerate(table)
    run("table.session.open", {"table_id": str(table.id)}, employee())
    first, second = the_same_attempt_twice_at_once({"code": code, "lines": [{"product_id": str(dishes["cola"].id)}]})
    assert getattr(second, "id", second) == first.id
    assert (Order.objects.count(), Check.objects.get().lines.count()) == (1, 1)


def test_the_same_attempt_for_pickup_sent_twice_at_once_is_one_order_for_one_card(noon, pickup_on, dishes):
    week()
    pickup = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    first, second = the_same_attempt_twice_at_once({"lines": [{"product_id": str(dishes["cola"].id)}], "pickup": pickup})
    assert getattr(second, "id", second) == first.id
    assert (Order.objects.count(), Customer.objects.count()) == (1, 1)
