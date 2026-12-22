"""Erasing a customer's personal data in Customers (ONLINE_ORDER-F17): her delivery orders are left without where they
went, whatever their state, and keep everything else. The check of Sales keeps its copy, and an order that still waited
can only be rejected.
"""

from uuid import UUID

import pytest
from live.context import system_context
from live.errors import Conflict, PermissionDenied
from live.models import OutboxEvent

from apps.online_order import events as online_order_events
from apps.online_order.models import Order
from apps.sale.models.orders import Order as Check
from base import relay
from base.tenancy.context import use_hub

from .conftest import ADDRESS, HUB_DB, A, B, ctx_for, deliver, dish, employee, events, run, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

ERASED = "customer.customer.erased"
REACTION = "online_order.customer.erase"
OWN = "online_order.customer.erased"
KEPT = ("channel", "customer_id", "pickup_at", "delivery_fee", "total", "status", "decided_by", "decided_at", "created_at")


@pytest.fixture
def delivering(noon, delivery_on, centre):
    """Noon in business A, open all day and delivering to 28001 and 28002."""
    week()


def erase_in_customers(customer_id) -> dict:
    """Her data erased in Customers: the payload of the event it records."""
    run("customer.customer.erase", {"id": str(customer_id)}, ctx_for("hub_owner"))
    return events(ERASED)[-1]


def react(payload: dict):
    return online_order_events.react(A, ERASED, payload)


def where() -> set[tuple[str, str]]:
    return set(Order.objects.values_list("address", "postal_code"))


def kept() -> list[tuple]:
    orders = Order.objects.order_by("id")
    lines = [list(order.lines.values_list("name", "quantity", "unit_price", "notes")) for order in orders]
    return [(*order, rows) for order, rows in zip(orders.values_list(*KEPT), lines, strict=True)]


def test_her_delivery_orders_lose_where_they_went_whatever_their_state_and_keep_the_rest(delivering, dishes):
    pending, accepted, rejected = (deliver(dish(dishes["croquettes"], 2)).id for _ in range(3))
    run("online_order.order.accept", {"id": str(accepted)}, employee())
    run("online_order.order.reject", {"id": str(rejected)}, employee())
    before, customer_id = kept(), Order.objects.get(pk=pending).customer_id
    assert react(erase_in_customers(customer_id)).changed == 3
    assert where() == {("", "")}
    assert kept() == before
    assert {row[KEPT.index("status")] for row in before} == {"pending", "accepted", "rejected"}


def test_another_customer_s_order_keeps_where_it_goes(delivering, dishes):
    hers = deliver(dish(dishes["croquettes"], 2))
    his = deliver(dish(dishes["croquettes"], 2), name="Luis Gil", phone="600333444")
    react(erase_in_customers(Order.objects.get(pk=hers.id).customer_id))
    assert (Order.objects.get(pk=hers.id).address, Order.objects.get(pk=his.id).address) == ("", ADDRESS)
    assert Order.objects.get(pk=his.id).postal_code == "28001"


def test_repeated_it_changes_nothing_and_announces_it_once(delivering, dishes):
    deliver(dish(dishes["croquettes"], 2))
    payload = erase_in_customers(Order.objects.get().customer_id)
    assert (react(payload).changed, react(payload).changed) == (1, 0)
    assert events(OWN) == [payload]


def test_an_address_or_a_postal_code_alone_goes_too(delivering, dishes):
    first, second = (deliver(dish(dishes["croquettes"], 2)).id for _ in range(2))
    Order.objects.filter(pk=first).update(address="")
    Order.objects.filter(pk=second).update(postal_code="")
    assert react(erase_in_customers(Order.objects.get(pk=first).customer_id)).changed == 2
    assert where() == {("", "")}


def test_an_order_for_pickup_has_nothing_to_lose(noon, pickup_on, dishes):
    week()
    details = {"name": "Ana García", "phone": "600111222", "time": "13:30"}
    run("online_order.public.send", {"lines": [dish(dishes["cola"])], "pickup": details}, visitor())
    assert react(erase_in_customers(Order.objects.get().customer_id)).changed == 0
    assert events(OWN) == []


def test_the_orders_of_a_duplicate_merged_into_her_card_lose_it_too(delivering, dishes):
    """The move to the card that stays may still be on its way when her data is erased."""
    deliver(dish(dishes["croquettes"], 2))
    absorbed = Order.objects.get().customer_id
    stays = run("customer.customer.create", {"name": "Ana García López", "phone": "600999888"}, employee())
    run("customer.customer.merge", {"id": str(stays.id), "absorbed_id": str(absorbed)}, ctx_for("hub_owner"))
    erase_in_customers(stays.id)
    for payload in events(ERASED):
        react(payload)
    assert where() == {("", "")}


def test_orders_say_neither_who_nor_where_and_one_that_waited_can_only_be_rejected(delivering, dishes):
    sent = deliver(dish(dishes["croquettes"], 2))
    react(erase_in_customers(Order.objects.get().customer_id))
    [row] = run("online_order.order.list", {}, employee()).rows
    assert (row.customer_name, row.customer_phone, row.address, row.postal_code) == (None, None, "", "")
    assert (row.delivery_fee, row.total) == (250, 1750)
    with pytest.raises(Conflict) as refused:
        run("online_order.order.accept", {"id": str(sent.id)}, employee())
    assert refused.value.code == "online_order.no_delivery_address"
    assert (Check.objects.count(), Order.objects.get().status) == (0, "pending")
    assert run("online_order.order.reject", {"id": str(sent.id)}, employee()).status == "rejected"


def test_the_check_of_sales_keeps_its_copy(delivering, dishes):
    run("online_order.order.accept", {"id": str(deliver(dish(dishes["croquettes"], 2)).id)}, employee())
    react(erase_in_customers(Order.objects.get().customer_id))
    delivery = Check.objects.get().lines.order_by("position").last()
    assert delivery.notes == f"{ADDRESS} · 28001 · +34 600 111 222"


def test_another_business_s_orders_keep_theirs(delivering, dishes, hub_b):
    deliver(dish(dishes["croquettes"], 2))
    mine = Order.objects.get()
    with use_hub(hub_b):
        Order.objects.create(
            channel="delivery",
            customer_id=mine.customer_id,
            pickup_at=mine.pickup_at,
            address="Elsewhere 1",
            postal_code="08001",
            total=100,
        )
    react(erase_in_customers(mine.customer_id))
    assert where() == {("", "")}
    with use_hub(hub_b):
        assert where() == {("Elsewhere 1", "08001")}
        assert not OutboxEvent.objects.filter(name=OWN, scope_key=B.key).exists()


def test_the_relay_hands_an_erasure_in_customers_to_this_app():
    erased = OutboxEvent(scope_kind=A.kind, scope_key=A.key, name=ERASED)
    assert "online_order" in relay.listeners(erased)


def test_the_rest_of_the_event_is_ignored(delivering, dishes):
    deliver(dish(dishes["croquettes"], 2))
    payload = {"id": str(Order.objects.get().customer_id)}
    assert react({**payload, "more": "data"}).changed == 1
    assert events(OWN) == [payload]


def test_the_reaction_is_the_system_s_alone():
    payload = {"id": str(UUID(int=7))}
    with pytest.raises(PermissionDenied):
        run(REACTION, payload, ctx_for("hub_owner"))
    assert run(REACTION, payload, system_context(A)).changed == 0
