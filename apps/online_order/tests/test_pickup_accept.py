"""Accepting a pickup order (ONLINE_ORDER-F10, F11): a new takeaway check of Sales, titled with the customer's name and
the pickup time in the business's language, from an online order, with the customer's card on it; its lines at Sales'
prices go to the kitchen as a takeaway round. A deleted card leaves the check without a customer; a card merged into
another hands its orders to the card that stays. What Sales refuses leaves the order waiting and nothing written.
"""


import pytest
from live.context import system_context
from live.errors import Conflict, PermissionDenied
from live.models import OutboxEvent

from apps.customer.models import Customer, OrderLink
from apps.online_order import events as online_order_events
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check
from base import relay
from base.models import Hub
from base.tenancy.context import use_hub

from .conftest import HUB_DB, A, B, ctx_for, dish, employee, run, visitor, week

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


def events(name: str) -> list[dict]:
    return list(OutboxEvent.objects.filter(name=name).order_by("id").values_list("payload", flat=True))


def linked_customer(check: Check):
    return run("customer.order.customer", {"order_id": str(check.id)}, employee()).customer_id


def test_accepting_opens_a_takeaway_check_with_the_customer_and_sends_it_to_the_kitchen(open_for_pickup, dishes):
    sent = order_ahead(dish(dishes["croquettes"], 2, notes="No salt"), dish(dishes["cola"]))
    OutboxEvent.objects.all().delete()
    accepted = accept(sent.id)
    order, check = Order.objects.get(), Check.objects.get()
    assert (accepted.status, order.status, order.decided_by) == ("accepted", "accepted", "tester")
    assert (check.status, check.source, check.label) == ("open", "online", "Ana García · 13:30")
    assert [(line.name, int(line.quantity), line.notes, line.unit_price) for line in check.lines.order_by("position")] == [
        ("Croquettes", 2, "No salt", 750),
        ("Cola", 1, "", 250),
    ]
    assert linked_customer(check) == order.customer_id == Customer.objects.get().id
    [fired] = events("sale.order.fired")
    assert (fired["order_id"], fired["channel"], fired["label"]) == (str(check.id), "takeaway", "Ana García · 13:30")
    assert events("online_order.order.accepted") == [
        {"order_id": str(order.id), "table_id": None, "sale_order_id": str(check.id), "total": 1750}
    ]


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
    assert (check.label, linked_customer(check), OrderLink.objects.count()) == ("Pickup · 13:30", None, 0)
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
    assert (check.label, linked_customer(check)) == ("Ana García López · 13:30", stays.id)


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


def test_a_dish_no_longer_sold_leaves_it_waiting_and_writes_nothing(open_for_pickup, dishes):
    sent = order_ahead(dish(dishes["croquettes"]), dish(dishes["cola"]))
    dishes["cola"].is_sold_out = True
    dishes["cola"].save(update_fields=["is_sold_out"])
    with pytest.raises(Conflict) as refused:
        accept(sent.id)
    assert refused.value.code == "sale.product_sold_out"
    assert (Order.objects.get().status, Check.objects.count(), OrderLink.objects.count()) == ("pending", 0, 0)


def test_whoever_may_not_write_in_a_check_accepts_nothing(open_for_pickup, dishes):
    sent = order_ahead(dish(dishes["cola"]))
    no_sales = ctx_for(None, permissions=set(employee().permissions) - {"sale.add_sale"})
    with pytest.raises(PermissionDenied):
        accept(sent.id, no_sales)
    assert (Order.objects.get().status, Check.objects.count()) == ("pending", 0)


def test_accepting_in_one_business_leaves_the_other_alone(open_for_pickup, dishes, hub_b):
    from apps.combo.tests.conftest import make_product

    with use_hub(hub_b):
        for weekday in range(7):
            hours = {"weekday": weekday, "is_closed": False, "intervals": [{"open_time": "00:00", "close_time": "00:00"}]}
            run("schedule.week.set_day", hours, ctx_for("hub_owner", B))
        run("online_order.settings.update", {"pickup_orders": True}, ctx_for("hub_owner", B))
        water = make_product("Water", price=150, sku="WAT")
        theirs = order_ahead(dish(water), scope=B)
    ours = order_ahead(dish(dishes["cola"]))
    accept(ours.id)
    with use_hub(hub_b):
        assert (Order.objects.get(pk=theirs.id).status, Check.objects.count()) == ("pending", 0)
    assert Check.objects.count() == 1
