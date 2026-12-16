"""Real sessions in threads, real row locks: an order sent while the table's QR is being regenerated, and orders of one
table decided at once.

The send holds the row of the table's code until it commits, so a regeneration that has already changed the code makes
the send wait, and the old code then opens nothing: no order is ever saved for a QR that no longer works. Accepting and
rejecting hold the same row and then the order's: two orders of a table without a check accepted at once open one
check, and one order decided by two people at once is decided once, also when its table has no code row any more.
"""

import pytest

from apps.customer.tests.conftest import writes
from apps.online_order.models import Order, TableCode
from apps.sale.models.orders import Order as Check
from apps.table.models import TableSession
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, ctx_for, make_table, regenerate, run, visitor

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


def waiting_orders(dishes, how_many: int) -> list:
    code = regenerate(make_table("4"))
    line = {"product_id": str(dishes["cola"].id)}
    return [run("online_order.public.send", {"code": code, "lines": [line]}, visitor()).id for _ in range(how_many)]


def decide(name: str, order_id):
    return lambda: run(name, {"id": str(order_id)}, ctx_for("hub_employee"))


def test_two_orders_of_a_table_without_a_check_accepted_at_once_open_one_check(dishes):
    first, second = waiting_orders(dishes, 2)
    with meanwhile(writes("table_tablesession"), decide("online_order.order.accept", second)) as other:
        decide("online_order.order.accept", first)()
    assert getattr(other[0], "status", other[0]) == "accepted"
    assert set(Order.objects.values_list("status", flat=True)) == {"accepted"}
    [session] = TableSession.objects.all()
    assert Check.objects.get(pk=session.order_id).lines.count() == 2


def test_an_order_decided_by_two_people_at_once_is_decided_once(dishes):
    [order_id] = waiting_orders(dishes, 1)
    with meanwhile(writes("online_order_order"), decide("online_order.order.reject", order_id)) as other:
        decide("online_order.order.accept", order_id)()
    assert getattr(other[0], "code", other[0]) == "online_order.order_decided"
    assert (Order.objects.get().status, TableSession.objects.count()) == ("accepted", 1)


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
    assert getattr(other[0], "status", other[0]) == "accepted"
    assert set(Order.objects.values_list("status", flat=True)) == {"accepted"}
    [session] = TableSession.objects.all()
    assert Check.objects.get(pk=session.order_id).lines.count() == 2


def cancel(code: str, order_id):
    return lambda: run("online_order.public.cancel", {"code": code, "id": str(order_id)}, visitor())


def waiting_order(dishes) -> tuple[str, object]:
    code = regenerate(make_table("4"))
    return code, run("online_order.public.send", {"code": code, "lines": [{"product_id": str(dishes["cola"].id)}]}, visitor()).id


def test_an_order_its_customer_cancels_while_the_staff_accepts_it_is_accepted_once(dishes):
    code, order_id = waiting_order(dishes)
    with meanwhile(writes("online_order_order"), cancel(code, order_id)) as other:
        decide("online_order.order.accept", order_id)()
    assert getattr(other[0], "code", other[0]) == "online_order.order_decided"
    assert (Order.objects.get().status, TableSession.objects.count()) == ("accepted", 1)


def test_an_order_the_staff_accepts_while_its_customer_cancels_it_is_cancelled_once(dishes):
    code, order_id = waiting_order(dishes)
    with meanwhile(writes("online_order_order"), decide("online_order.order.accept", order_id)) as other:
        cancel(code, order_id)()
    assert getattr(other[0], "code", other[0]) == "online_order.order_decided"
    assert (Order.objects.get().status, TableSession.objects.count()) == ("cancelled", 0)


def test_an_order_cancelled_with_its_qr_while_it_is_regenerated_waits_and_cancels_nothing(dishes):
    code, order_id = waiting_order(dishes)
    table_id = TableCode.objects.get(code=code).table_id
    with meanwhile(writes("online_order_tablecode"), cancel(code, order_id)) as other:
        run("online_order.qr_code.regenerate", {"id": str(table_id)}, ctx_for())
    assert getattr(other[0], "code", other[0]) == "online_order.qr_not_active"
    assert Order.objects.get().status == "pending"
