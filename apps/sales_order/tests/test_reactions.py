"""Sales orders follows Customers (SALES_ORDER-F13, F14): a card merged into another hands its orders to the card
that stays, and the orders of an erased card forget its name; a repeated event changes nothing."""

from live.models import OutboxEvent

from apps.sales_order import events
from apps.sales_order.models import SalesOrder

from .conftest import HUB_DB, A, customer, run, take

pytestmark = HUB_DB


def react(name: str, payload: dict):
    return events.react(A, name, payload)


def test_the_orders_of_a_merged_card_move_to_the_card_that_stays_with_its_name(shop):
    double = customer("Bar La Plaza (bis)")
    order = take(double, (shop.beer, 1))
    OutboxEvent.objects.all().delete()

    moved = react("customer.customer.merged", {"id": str(shop.plaza.id), "absorbed_id": str(double.id)})

    assert moved.changed == 1
    kept = SalesOrder.objects.get(pk=order.id)
    assert (kept.customer_id, kept.customer_name) == (shop.plaza.id, "Bar La Plaza")
    assert list(OutboxEvent.objects.values_list("name", flat=True)) == ["sales_order.order.updated"]
    assert react("customer.customer.merged", {"id": str(shop.plaza.id), "absorbed_id": str(double.id)}).changed == 0


def test_the_orders_of_an_erased_card_forget_its_name(shop):
    order = take(shop.arcos, (shop.beer, 1))
    run("customer.customer.erase", {"id": str(shop.arcos.id), "reason": "Asked to"})

    forgotten = react("customer.customer.erased", {"id": str(shop.arcos.id)})

    assert forgotten.changed == 1
    assert SalesOrder.objects.get(pk=order.id).customer_name == ""
    assert react("customer.customer.erased", {"id": str(shop.arcos.id)}).changed == 0
