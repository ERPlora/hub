"""Real sessions in threads, real row locks: paying a table's check while its QR is regenerated, and two phones of the
same table paying at once (REDSYS-F03).

Paying holds the row of the table's code until it commits, as sending an order does: a regeneration that has already
changed the code makes the payment wait, and the old code then starts nothing. Two phones of one table meet at that
row and go one after the other: each gets an attempt of its own, with its own order number, and neither is refused.
"""

import pytest

from apps.customer.tests.conftest import writes
from apps.redsys.models import Payment
from apps.redsys.tests.conftest import deployment, settings_saved
from base.tenancy.tests.business import factory_data
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import HUB_DB_COMMITTED, employee, make_table, regenerate, run, visitor

__all__ = ["deployment", "factory_data", "plan_with_room"]

pytestmark = [HUB_DB_COMMITTED, pytest.mark.usefixtures("factory_data", "plan_with_room", "spa_manifest", "deployment")]


def seated_table(dishes):
    """Table 4 with its code and its check open with a cola, and its tables may pay: the code and the check's id."""
    settings_saved(table_payments=True)
    table = make_table("4")
    code = regenerate(table)
    check_id = run("table.session.open", {"table_id": str(table.id)}, employee()).order_id
    run("sale.order.add_line", {"order_id": str(check_id), "product_id": str(dishes["cola"].id)}, employee())
    return table, code, check_id


def paying(code: str, check_id):
    return lambda: run("online_order.public.pay", {"code": code, "order_id": str(check_id), "version": 2}, visitor())


def test_a_payment_started_while_its_qr_is_regenerated_waits_and_starts_nothing(dishes):
    table, old, check_id = seated_table(dishes)
    with meanwhile(writes("online_order_tablecode"), paying(old, check_id)) as started:
        regenerate(table)
    assert getattr(started[0], "code", started[0]) == "online_order.qr_not_active"
    assert Payment.objects.count() == 0


def test_two_phones_of_a_table_paying_at_once_get_an_attempt_and_a_number_each(dishes):
    _table, code, check_id = seated_table(dishes)
    with meanwhile(writes("redsys_payment"), paying(code, check_id)) as other:
        mine = paying(code, check_id)()
    assert not isinstance(other[0], Exception), other[0]
    attempts = Payment.objects.order_by("order_number")
    assert [attempt.id for attempt in attempts] == [mine.id, other[0].id]
    assert {attempt.order_id for attempt in attempts} == {check_id}
    assert [attempt.order_number[4:] for attempt in attempts] == ["00000001", "00000002"]
