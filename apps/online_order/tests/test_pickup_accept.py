"""Accepting a pickup order (ONLINE_ORDER-F10, F11): its lines go into its takeaway check at Sales' prices, and the
check is titled in the business's language. A deleted card leaves the check without a customer; a card merged into
another hands its orders to the card that stays. What it shares with a delivery order is in ``test_ahead_accept.py``.
"""


import pytest
from live.context import system_context
from live.errors import PermissionDenied
from live.models import OutboxEvent

from apps.customer.models import Customer, OrderLink
from apps.online_order import events as online_order_events
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check
from base import relay
from base.models import Hub

from .conftest import HUB_DB, A, ctx_for, dish, employee, events, linked_customer, run, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


@pytest.fixture
def open_for_pickup(noon, pickup_on):
    """Noon in business A, open all day and taking orders ahead for pickup."""
    week()


def order_ahead(*lines: dict, name="Ana García", phone="600111222", scope=A):
    """A pickup order for 13:30, sent from the pickup page of ``scope``'s business."""
    details = {"name": name, "phone": phone, "time": "13:30"}
    door = ctx_for(None, scope, permissions={"online_order.public"})
    return run("online_order.public.send", {"lines": list(lines), "pickup": details}, door)


def accept(order_id, ctx=None):
    return run("online_order.order.accept", {"id": str(order_id)}, ctx or employee())


def test_its_lines_go_into_the_takeaway_check_at_sales_prices(open_for_pickup, dishes):
    accept(order_ahead(dish(dishes["croquettes"], 2, notes="No salt"), dish(dishes["cola"])).id)
    check = Check.objects.get()
    assert [(line.name, int(line.quantity), line.notes, line.unit_price) for line in check.lines.order_by("position")] == [
        ("Croquettes", 2, "No salt", 750),
        ("Cola", 1, "", 250),
    ]
    assert linked_customer(check) == Customer.objects.get().id


def test_the_customer_s_page_shows_it_accepted(open_for_pickup, dishes):
    sent = order_ahead(dish(dishes["cola"]))
    accept(sent.id)
    read = run("online_order.public.orders", {"ids": [str(sent.id)]}, visitor())
    assert [(row.id, row.status) for row in read.orders] == [(sent.id, "accepted")]


def test_the_check_is_titled_in_the_business_s_language_whoever_accepts(open_for_pickup, dishes):
    Hub.objects.filter(slug=A.key).update(language="es")
    sent = order_ahead(dish(dishes["cola"]))
    run("customer.customer.delete", {"id": str(Order.objects.get().customer_id)}, ctx_for("hub_owner"))
    accept(sent.id)
    assert Check.objects.get().label == "Para recoger · 13:30"


def test_a_deleted_card_is_accepted_into_a_check_without_a_customer(open_for_pickup, dishes):
    sent = order_ahead(dish(dishes["cola"]))
    run("customer.customer.delete", {"id": str(Order.objects.get().customer_id)}, ctx_for("hub_owner"))
    assert accept(sent.id).status == "accepted"
    check = Check.objects.get()
    assert (check.label, linked_customer(check), OrderLink.objects.count()) == ("Pickup · 1:30\u202fPM", None, 0)
    assert events("sale.order.fired")[-1]["channel"] == "takeaway"


def test_a_merged_card_hands_its_orders_to_the_card_that_stays_and_the_check_takes_that_one(open_for_pickup, dishes):
    stays = run("customer.customer.create", {"name": "Ana García López", "phone": "600999888"}, employee())
    sent = order_ahead(dish(dishes["cola"]))
    absorbed = Order.objects.get().customer_id
    run("customer.customer.merge", {"id": str(stays.id), "absorbed_id": str(absorbed)}, ctx_for("hub_owner"))
    payload = {"id": str(stays.id), "absorbed_id": str(absorbed)}
    moved = online_order_events.react(A, "customer.customer.merged", payload)
    again = online_order_events.react(A, "customer.customer.merged", payload)
    assert (moved.changed, again.changed, Order.objects.get().customer_id) == (1, 0, stays.id)
    assert events("online_order.customer.reassigned") == [payload]
    assert run("online_order.order.list", {}, employee()).rows[0].customer_name == "Ana García López"
    accept(sent.id)
    check = Check.objects.get()
    assert (check.label, linked_customer(check)) == ("Ana García López · 1:30\u202fPM", stays.id)


def test_the_relay_hands_a_merge_in_customers_to_this_app():
    merged = OutboxEvent(scope_kind=A.kind, scope_key=A.key, name="customer.customer.merged")
    assert "online_order" in relay.listeners(merged)


def test_the_merge_reaction_is_the_system_s_alone(open_for_pickup, dishes):
    order_ahead(dish(dishes["cola"]))
    payload = {"id": str(Customer.objects.get().id), "absorbed_id": str(Customer.objects.get().id)}
    reaction = "online_order.customer.reassign"
    with pytest.raises(PermissionDenied):
        run(reaction, payload, ctx_for("hub_owner", permissions=set(ctx_for("hub_owner").permissions)))
    assert run(reaction, payload, system_context(A)).changed == 0
