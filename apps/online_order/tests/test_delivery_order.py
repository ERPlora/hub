"""Ordering ahead for delivery (ONLINE_ORDER-F14): the pickup's path, with the address, the postal code and its zone.

Without a table's code, the customer sends the delivery details: their name, their phone, their address, their postal
code and a delivery time today. The postal code chooses the delivery zone: the order adds the zone's charge to its total
and is refused when its dishes do not reach the zone's minimum. The time, the customer's card and the waiting are the
pickup's. Nothing is saved when anything is refused.
"""

import pytest
from live.errors import Conflict, InvalidPayload
from live.models import OutboxEvent
from pydantic import ValidationError

from apps.customer.models import Customer
from apps.online_order.models import Order
from apps.online_order.schemas import PublicSendIn
from base.tenancy.context import use_hub
from base.tests.test_public_door import door

from .conftest import HUB_DB, dish, make_delivery_zone, run, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b", "delivery_on")]

SEND = "online_order.public.send"
ADDRESS = "Calle Mayor 3, 2.º B"


@pytest.fixture
def open_all_day(noon):
    week(open_all_day=True)
    return noon


@pytest.fixture
def centre():
    """Delivers to 28001 and 28002 for 2,50 €, when the dishes come to 10,00 € at least."""
    return make_delivery_zone("Centre", "28001", "28002", min_order=1000, delivery_fee=250)


def details(**more) -> dict:
    return {"name": "Ana García", "phone": "600111222", "address": ADDRESS, "postal_code": "28001", "time": "13:30", **more}


def deliver(*lines: dict, **more):
    return run(SEND, {"lines": list(lines), "delivery": details(**more)}, visitor())


def nothing_saved() -> bool:
    return (Order.objects.count(), Customer.objects.count()) == (0, 0)


def test_it_waits_as_pending_with_where_it_goes_and_the_zone_s_charge_in_its_total(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2), dish(dishes["cola"]))
    order = Order.objects.get()
    card = Customer.objects.get()
    assert (sent.id, sent.status, sent.total) == (order.id, "pending", 1500 + 250 + 250)
    assert (order.channel, order.table_id, order.customer_id) == ("delivery", None, card.id)
    assert (order.address, order.postal_code, order.delivery_fee) == (ADDRESS, "28001", 250)
    assert order.pickup_at == open_all_day.replace(hour=13, minute=30)
    assert (card.name, card.phone, card.source) == ("Ana García", "+34600111222", "website")


def test_the_postal_code_is_looked_for_as_the_zones_keep_it(open_all_day, dishes):
    make_delivery_zone("Westminster", "SW1A1AA", delivery_fee=500)
    deliver(dish(dishes["cola"]), postal_code=" sw1a 1aa ")
    assert (Order.objects.get().postal_code, Order.objects.get().total) == ("SW1A1AA", 750)


def test_a_free_delivery_adds_nothing(open_all_day, dishes):
    make_delivery_zone("Old town", "28005")
    assert deliver(dish(dishes["cola"]), postal_code="28005").total == 250


def test_the_card_with_that_phone_and_that_name_is_the_customer_s(open_all_day, dishes, centre):
    run("customer.customer.create", {"name": "Alba", "phone": "600111222"})
    ana = run("customer.customer.create", {"name": "Ana García", "phone": "600111222"})
    deliver(dish(dishes["croquettes"], 2))
    assert (Order.objects.get().customer_id, Customer.objects.count()) == (ana.id, 2)


def test_a_postal_code_of_no_zone_saves_nothing(open_all_day, dishes, centre):
    with pytest.raises(Conflict) as refused:
        deliver(dish(dishes["croquettes"], 2), postal_code="08001")
    assert (refused.value.code, list(refused.value.fields)) == ("online_order.no_delivery_zone", ["delivery.postal_code"])
    assert nothing_saved()


def test_the_zone_s_minimum_is_of_the_dishes_without_the_charge(open_all_day, dishes, centre):
    # 7,50 € of croquettes and 2,50 € of delivery make 10,00 €, but the dishes alone do not reach it.
    with pytest.raises(Conflict) as refused:
        deliver(dish(dishes["croquettes"]))
    assert (refused.value.code, refused.value.fields) == ("online_order.below_minimum", None)
    assert nothing_saved()
    assert deliver(dish(dishes["croquettes"]), dish(dishes["cola"])).total == 1000 + 250


@pytest.mark.parametrize(
    ("open_hours", "time", "code"),
    [(True, "12:00", "online_order.delivery_past"), (False, "13:30", "online_order.delivery_closed")],
)
def test_a_time_already_passed_or_when_the_business_is_closed_saves_nothing(noon, dishes, centre, open_hours, time, code):
    week(open_all_day=open_hours)
    with pytest.raises(Conflict) as refused:
        deliver(dish(dishes["croquettes"], 2), time=time)
    assert (refused.value.code, list(refused.value.fields)) == (code, ["delivery.time"])
    assert nothing_saved()


def test_a_phone_customers_cannot_read_is_refused_on_its_field(open_all_day, dishes, centre):
    with pytest.raises(InvalidPayload) as refused:
        deliver(dish(dishes["croquettes"], 2), phone="not a phone")
    assert (refused.value.code, list(refused.value.fields)) == ("customer.phone_invalid", ["delivery.phone"])
    assert nothing_saved()


def test_turned_off_nothing_is_sent_even_to_a_zone(open_all_day, dishes, centre):
    run("online_order.settings.update", {"delivery_orders": False})
    with pytest.raises(Conflict) as refused:
        deliver(dish(dishes["croquettes"], 2))
    assert refused.value.code == "online_order.delivery_off"
    assert nothing_saved()


def test_pickup_turned_off_does_not_stop_delivery(open_all_day, dishes, centre):
    assert run("online_order.settings.get", {}).pickup_orders is False
    assert deliver(dish(dishes["croquettes"], 2)).status == "pending"


@pytest.mark.parametrize("missing", [{"address": " "}, {"postal_code": ""}, {"address": None}, {"postal_code": None}])
def test_an_address_and_a_postal_code_are_needed(missing):
    body = details(**missing)
    body = {key: value for key, value in body.items() if value is not None}
    with pytest.raises(ValidationError) as refused:
        PublicSendIn.model_validate({"lines": [{"product_id": "0" * 32}], "delivery": body})
    assert [error["loc"] for error in refused.value.errors()] == [("delivery", *missing)]


@pytest.mark.parametrize(
    "where",
    [{}, {"code": "abc", "delivery": details()}, {"pickup": {"name": "Ana", "phone": "6", "time": "13:30"},
                                                  "delivery": details()}],
)
def test_one_of_a_table_s_code_the_pickup_details_or_the_delivery_details(where):
    with pytest.raises(ValidationError):
        PublicSendIn.model_validate({"lines": [{"product_id": "0" * 32}], **where})


def test_never_auto_accepted_and_its_event_has_the_charge_in_its_total(open_all_day, dishes, centre):
    run("online_order.settings.update", {"auto_accept": True})
    OutboxEvent.objects.all().delete()
    sent = deliver(dish(dishes["croquettes"], 2))
    assert sent.status == "pending"
    payloads = OutboxEvent.objects.filter(name="online_order.order.sent").values_list("payload", flat=True)
    assert list(payloads) == [{"order_id": str(sent.id), "table_id": None, "total": 1750}]


def test_it_waits_in_the_queue_with_where_it_goes_and_its_charge(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2))
    row = run("online_order.order.list", {}).rows[0]
    assert (row.id, row.channel, row.customer_name, row.customer_phone) == (sent.id, "delivery", "Ana García", "+34600111222")
    assert (row.address, row.postal_code, row.delivery_fee, row.total) == (ADDRESS, "28001", 250, 1750)
    assert row.pickup_at == open_all_day.replace(hour=13, minute=30)
    assert run("online_order.order.count_pending", {}).count == 1
    assert run("online_order.order.get", {"id": str(sent.id)}).label == "Ana García"


def test_a_table_s_order_in_the_queue_goes_nowhere(table_code, dishes):
    run("online_order.public.send", {"code": table_code, "lines": [dish(dishes["cola"])]}, visitor())
    row = run("online_order.order.list", {}).rows[0]
    assert (row.address, row.postal_code, row.delivery_fee) == (None, None, None)


def test_it_cannot_be_accepted_yet_and_can_be_rejected(open_all_day, dishes, centre):
    sent = deliver(dish(dishes["croquettes"], 2))
    with pytest.raises(Conflict) as refused:
        run("online_order.order.accept", {"id": str(sent.id)})
    assert refused.value.code == "online_order.delivery_not_acceptable"
    assert Order.objects.get().status == "pending"
    assert run("online_order.order.reject", {"id": str(sent.id)}).status == "rejected"


def test_the_door_says_the_minimum_in_the_customer_s_language_and_the_business_s_money(client, open_all_day, dishes, centre):
    body = {"lines": [dish(dishes["croquettes"])], "delivery": details()}
    refused = door(client, SEND, body, HTTP_ACCEPT_LANGUAGE="es")
    error = refused.json()["error"]
    assert (refused.status_code, error["code"]) == (409, "online_order.below_minimum")
    assert error["message"] == "El pedido mínimo a domicilio en tu zona es de 10,00\xa0€: añade algo más."


@pytest.mark.parametrize(
    ("more", "field", "message"),
    [
        ({"postal_code": "08001"}, "delivery.postal_code", "No llevamos pedidos a ese código postal."),
        ({"time": "23:30"}, "delivery.time", "A esa hora no se entrega: elige una hora dentro del horario de hoy."),
        ({"time": "11:00"}, "delivery.time", "Esa hora ya ha pasado: elige una más tarde."),
    ],
)
def test_the_door_says_why_on_its_field_in_the_customer_s_language(client, noon, dishes, centre, more, field, message):
    week(hours=("09:00", "23:00"))
    body = {"lines": [dish(dishes["croquettes"], 2)], "delivery": details(**more)}
    refused = door(client, SEND, body, HTTP_ACCEPT_LANGUAGE="es")
    assert (refused.status_code, refused.json()["error"]["fields"]) == (409, {field: message})


def test_the_door_refuses_a_missing_address_on_its_field(client, open_all_day, dishes, centre):
    body = {"lines": [dish(dishes["croquettes"], 2)], "delivery": details(address="")}
    refused = door(client, SEND, body)
    assert (refused.status_code, list(refused.json()["error"]["fields"])) == (422, ["delivery.address"])


def test_the_door_refuses_while_off_in_the_customer_s_language(client, open_all_day, dishes, centre):
    run("online_order.settings.update", {"delivery_orders": False})
    body = {"lines": [dish(dishes["croquettes"], 2)], "delivery": details()}
    error = door(client, SEND, body, HTTP_ACCEPT_LANGUAGE="es").json()["error"]
    assert (error["code"], error["message"]) == (
        "online_order.delivery_off", "Este negocio no acepta encargos a domicilio ahora."
    )


def test_another_business_s_zones_do_not_deliver_here(open_all_day, dishes, hub_b):
    with use_hub(hub_b):
        make_delivery_zone("Theirs", "28001", delivery_fee=100)
    with pytest.raises(Conflict) as refused:
        deliver(dish(dishes["croquettes"], 2))
    assert refused.value.code == "online_order.no_delivery_zone"
