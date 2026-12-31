"""Accepting an order ahead, for pickup (ONLINE_ORDER-F10) or for delivery (ONLINE_ORDER-F15), alike: its own check of
Sales titled with the customer's name and the time, as an online order's and with the customer on it, and its round to
the kitchen as what it is ordered for. What is refused leaves the order waiting and nothing written.
"""

import pytest
from live.errors import Conflict, PermissionDenied

from apps.customer.models import OrderLink
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check
from base.tenancy.context import use_hub

from .conftest import (
    HUB_DB,
    A,
    B,
    ctx_for,
    delivery_details,
    dish,
    employee,
    events,
    linked_customer,
    make_delivery_zone,
    run,
    week,
)

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

#: The kitchen's order type of each way of ordering ahead.
KITCHEN = {"pickup": "takeaway", "delivery": "delivery"}


def taking_orders_ahead(block: str, scope=A) -> None:
    """The business of ``scope`` taking orders ahead for ``block``, delivering to 28001."""
    run("online_order.settings.update", {f"{block}_orders": True}, ctx_for("hub_owner", scope))
    if block == "delivery":
        make_delivery_zone("Centre", "28001", delivery_fee=250)


@pytest.fixture(params=["pickup", "delivery"])
def ahead(request, noon) -> str:
    """Business A open all day and taking orders ahead for pickup, and then for delivery: the block the order-ahead page
    sends."""
    week()
    taking_orders_ahead(request.param)
    return request.param


def order_ahead(block: str, *lines: dict, scope=A):
    """Ana García's order for 13:30, for ``block``, sent from the order-ahead page of ``scope``'s business."""
    details = delivery_details() if block == "delivery" else {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    door = ctx_for(None, scope, permissions={"online_order.public"})
    return run("online_order.public.send", {"lines": list(lines), block: details}, door)


def accept(order_id, ctx=None):
    return run("online_order.order.accept", {"id": str(order_id)}, ctx or employee())


def test_it_opens_its_own_check_with_the_customer_and_sends_it_to_the_kitchen(ahead, dishes):
    sent = order_ahead(ahead, dish(dishes["croquettes"], 2))
    accepted = accept(sent.id)
    order, check = Order.objects.get(), Check.objects.get()
    assert (accepted.status, order.status, order.decided_by) == ("accepted", "accepted", "tester")
    assert accepted.sale_order_id == check.id
    assert (check.status, check.source, check.label) == ("open", "online", "Ana García · 1:30\u202fPM")
    assert linked_customer(check) == order.customer_id
    [fired] = events("sale.order.fired")
    assert (fired["order_id"], fired["channel"], fired["label"]) == (str(check.id), KITCHEN[ahead], "Ana García · 1:30\u202fPM")
    assert events("online_order.order.accepted") == [
        {"order_id": str(order.id), "table_id": None, "sale_order_id": str(check.id), "total": sent.total}
    ]


def test_one_already_decided_is_refused(ahead, dishes):
    sent = order_ahead(ahead, dish(dishes["croquettes"], 2))
    run("online_order.order.reject", {"id": str(sent.id)})
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert (refused.value.code, Order.objects.get().status, Check.objects.count()) == (
        "online_order.order_decided", "rejected", 0
    )


def test_a_dish_no_longer_sold_leaves_it_waiting_and_writes_nothing(ahead, dishes):
    sent = order_ahead(ahead, dish(dishes["croquettes"]), dish(dishes["cola"], 2))
    dishes["cola"].is_sold_out = True
    dishes["cola"].save(update_fields=["is_sold_out"])
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert refused.value.code == "sale.product_sold_out"
    assert (Order.objects.get().status, Check.objects.count(), OrderLink.objects.count()) == ("pending", 0, 0)


def test_whoever_may_not_write_in_a_check_accepts_nothing(ahead, dishes):
    sent = order_ahead(ahead, dish(dishes["croquettes"], 2))
    no_sales = ctx_for(None, permissions=set(employee().permissions) - {"sale.add_sale"})
    with pytest.raises(PermissionDenied):
        accept(sent.id, no_sales)
    assert (Order.objects.get().status, Check.objects.count()) == ("pending", 0)


def test_accepting_in_one_business_leaves_the_other_alone(ahead, dishes, hub_b):
    from apps.combo.tests.conftest import make_product

    with use_hub(hub_b):
        hours = {"is_closed": False, "intervals": [{"open_time": "00:00", "close_time": "00:00"}]}
        for weekday in range(7):
            run("schedule.week.set_day", {"weekday": weekday, **hours}, ctx_for("hub_owner", B))
        taking_orders_ahead(ahead, B)
        theirs = order_ahead(ahead, dish(make_product("Water", price=1500, sku="WAT")), scope=B)
    accept(order_ahead(ahead, dish(dishes["croquettes"], 2)).id)
    with use_hub(hub_b):
        assert (Order.objects.get(pk=theirs.id).status, Check.objects.count()) == ("pending", 0)
    assert Check.objects.count() == 1
