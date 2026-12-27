"""An order saved (SALES_ORDER-F05), or delivered and invoiced (SALES_ORDER-F06), twice by the same attempt: the answer of
the first was lost on its way and «Save order» or «Issue invoice» is pressed again. One order, and one invoice and one
delivery."""

from functools import partial

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.invoice.models import Invoice
from apps.sales_order.models import SalesOrder
from base.tenancy.tests.business import HUB_DB_COMMITTED, factory_data
from base.tenancy.tests.concurrency import at_once, plan_with_room
from base.tests.sent_twice import sent_twice

from .conftest import HUB_DB, lines, run, take

__all__ = ["factory_data", "plan_with_room"]

KEY = "sales-order-0190c5a0-0001"
SAVE_KEY = "sales-order-new-0190c5a0-0002"


def deliver(shop, boxes=10, **order):
    """A new order of ``boxes`` cases of beer, delivered and paid in cash, unless ``order`` names one."""
    order = order or {"customer_id": str(shop.plaza.id)}
    return run("sales_order.order.deliver", {**order, "lines": lines((shop.beer, boxes)), "payment": "cash", "attempt_key": KEY})


def made() -> tuple[int, int, int]:
    """The orders, the invoices and the deliveries told to Inventory."""
    delivered = OutboxEvent.objects.filter(name="sales_order.order.delivered").count()
    return SalesOrder.objects.count(), Invoice.objects.count(), delivered


@HUB_DB
@pytest.mark.usefixtures("issuer", "nothing_leaves")
def test_a_new_order_sent_again_gets_the_order_it_delivered(shop):
    first, again = sent_twice("sales_order.order.deliver", lambda attempt_key: deliver(shop), KEY)
    assert (again.number, again.invoice_number, again.status) == (first.number, first.invoice_number, "invoiced")
    assert made() == (1, 1, 1)


@HUB_DB
@pytest.mark.usefixtures("issuer", "nothing_leaves")
def test_a_pending_order_sent_again_gets_its_invoice_too(shop):
    pending = {"id": str(take(shop.plaza, (shop.beer, 1)).id)}
    first = deliver(shop, **pending)
    assert deliver(shop, **pending).invoice_number == first.invoice_number
    assert made() == (1, 1, 1)


@HUB_DB
@pytest.mark.usefixtures("issuer", "nothing_leaves")
def test_its_key_with_another_order_is_refused_naming_the_invoice_already_issued(shop):
    first = deliver(shop)
    with pytest.raises(Conflict) as refused:
        deliver(shop, 12)
    assert refused.value.code == "sales_order.attempt_key_reused"
    assert first.invoice_number in refused.value.message
    assert made() == (1, 1, 1)


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("plan_with_room", "factory_data", "issuer", "nothing_leaves")
def test_the_same_new_order_twice_at_once_is_one_order_and_one_invoice(shop):
    results = at_once(*[partial(deliver, shop)] * 2)
    assert len({result.invoice_number for result in results}) == 1
    assert made() == (1, 1, 1)


def save(shop, boxes=10, key=SAVE_KEY):
    """A new order of ``boxes`` cases of beer, saved pending delivery by the attempt ``key``."""
    return take(shop.plaza, (shop.beer, boxes), attempt_key=key)


def saved() -> tuple[int, int]:
    """The orders and their announcements."""
    return SalesOrder.objects.count(), OutboxEvent.objects.filter(name="sales_order.order.created").count()


@HUB_DB
def test_an_order_saved_again_by_the_same_attempt_gets_the_order_it_saved(shop):
    first, again = sent_twice("sales_order.order.create", lambda attempt_key: save(shop, key=attempt_key), SAVE_KEY)
    assert (again.id, again.number, again.status) == (first.id, first.number, "pending")
    assert saved() == (1, 1)


@HUB_DB
def test_two_attempts_with_the_same_order_are_two_orders(shop):
    save(shop)
    save(shop, key=f"{SAVE_KEY}-other")
    assert saved() == (2, 2)


@HUB_DB
def test_its_key_with_another_order_is_refused_naming_the_order_already_saved(shop):
    first = save(shop)
    with pytest.raises(Conflict) as refused:
        save(shop, 12)
    assert refused.value.code == "sales_order.attempt_key_reused"
    assert refused.value.message == (
        f"Order {first.number} was already saved, as it was before your latest changes. Find it in Orders: saving it "
        "again makes another one."
    )
    assert saved() == (1, 1)


@HUB_DB_COMMITTED
@pytest.mark.usefixtures("plan_with_room", "factory_data")
def test_the_same_order_saved_three_times_at_once_is_one_order(shop):
    results = at_once(*[partial(save, shop)] * 3)
    assert len({result.number for result in results}) == 1
    assert saved() == (1, 1)
