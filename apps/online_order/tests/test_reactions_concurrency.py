"""Real sessions in threads, real row locks: a delivery order accepted while its customer's data is erased. Whoever
takes the order's row first wins: either it is accepted with where it goes on the check, or there is nowhere to take it
and no check is opened. Both ways the order keeps no address."""

import pytest
from live.context import system_context

from apps.customer.tests.conftest import writes
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check
from apps.tax.models import TaxCategory
from base.tenancy.tests.concurrency import meanwhile, plan_with_room

from .conftest import ADDRESS, HUB_DB_COMMITTED, A, deliver, dish, employee, run, week

__all__ = ["plan_with_room"]

pytestmark = [
    HUB_DB_COMMITTED,
    pytest.mark.usefixtures("plan_with_room", "spa_manifest", "noon", "delivery_on", "centre"),
]


@pytest.fixture
def sent(dishes):
    # A transactional test may start after another one emptied the factory catalogue of taxes.
    TaxCategory.objects.get_or_create(key="restaurant.delivery", defaults={"name": "Delivery"})
    week()
    return deliver(dish(dishes["croquettes"], 2))


def accept(order_id):
    return lambda: run("online_order.order.accept", {"id": str(order_id)}, employee())


def erase(customer_id):
    return lambda: run("online_order.customer.erase", {"id": str(customer_id)}, system_context(A))


def test_accepting_while_the_address_is_being_erased_waits_and_opens_nothing(sent):
    customer_id = Order.objects.get().customer_id
    with meanwhile(writes("online_order_order"), accept(sent.id)) as other:
        erase(customer_id)()
    assert getattr(other[0], "code", other[0]) == "online_order.no_delivery_address"
    order = Order.objects.get()
    assert (order.status, order.address, order.postal_code, Check.objects.count()) == ("pending", "", "", 0)


def test_erasing_while_the_order_is_being_accepted_waits_and_leaves_no_address_on_it(sent):
    customer_id = Order.objects.get().customer_id
    with meanwhile(writes("online_order_order"), erase(customer_id)) as other:
        accept(sent.id)()
    assert getattr(other[0], "changed", other[0]) == 1
    order = Order.objects.get()
    assert (order.status, order.address, order.postal_code) == ("accepted", "", "")
    assert Check.objects.get().lines.order_by("position").last().notes.startswith(ADDRESS)
