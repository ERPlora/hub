"""Turning orders ahead for pickup on and sharing their address (ONLINE_ORDER-F12).

They come off from the factory: the address to order ahead for pickup then says only the business's name, its menu and
a dish's options are not read, and nothing is sent. The settings give that address, which no code ends and never
changes. A table's page is not touched by the switch, and what a phone already sent is still read back. Each business
keeps its own switch.
"""

import pytest
from live.errors import Conflict
from live.models import OutboxEvent

from apps.customer.models import Customer
from apps.online_order import queries
from apps.online_order.models import Order
from base.tenancy.context import use_hub
from base.tests.test_public_door import B_HOST, door

from .conftest import HUB_DB, A, B, ctx_for, dish, run, visitor, week

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]

DETAILS = {"name": "Ana García", "phone": "600111222", "time": "13:30"}


def switch(on: bool, ctx=None):
    return run("online_order.settings.update", {"pickup_orders": on}, ctx)


def pickup_menu(ctx=None):
    return run("online_order.public.menu", {}, ctx or visitor())


def send_pickup(*lines: dict):
    return run("online_order.public.send", {"lines": list(lines), "pickup": DETAILS}, visitor())


def test_from_the_factory_it_is_off_and_the_settings_give_its_address(table_code):
    read = run("online_order.settings.get", {})
    assert read.pickup_orders is False
    assert read.pickup_url.endswith(f"/p/{A.key}/order")
    table = run("online_order.qr_code.list", {}).rows[0]
    assert table.url == f"{read.pickup_url}/{table_code}"


def test_while_off_the_pickup_page_reads_only_the_business_name(monkeypatch, dishes):
    monkeypatch.setattr(queries, "business_name", lambda scope: "Casa Pepe")
    menu = pickup_menu()
    assert (menu.pickup_off, menu.business_name) == (True, "Casa Pepe")
    assert (menu.groups, menu.combos, menu.ordering_open) == ([], [], False)


def test_while_off_a_dish_s_options_are_not_read_for_pickup(dishes):
    with pytest.raises(Conflict) as refused:
        run("online_order.public.options", {"product_id": str(dishes["cola"].id)}, visitor())
    assert refused.value.code == "online_order.pickup_off"


def test_while_off_nothing_is_sent_and_no_card_is_made(noon, dishes):
    week()
    with pytest.raises(Conflict) as refused:
        send_pickup(dish(dishes["cola"]))
    assert refused.value.code == "online_order.pickup_off"
    assert (Order.objects.count(), Customer.objects.count()) == (0, 0)


def test_a_table_s_page_does_not_depend_on_it(table_code, dishes):
    menu = run("online_order.public.menu", {"code": table_code}, visitor())
    assert menu.pickup_off is False
    assert menu.groups


def test_turned_on_the_pickup_page_reads_the_menu_and_sends(noon, dishes):
    week()
    switch(True)
    menu = pickup_menu()
    assert (menu.pickup_off, bool(menu.groups)) == (False, True)
    assert send_pickup(dish(dishes["cola"])).status == "pending"


def test_turned_off_again_what_was_sent_keeps_waiting_and_is_still_read(noon, dishes):
    week()
    switch(True)
    sent = send_pickup(dish(dishes["cola"]))
    switch(False)
    read = run("online_order.public.orders", {"ids": [str(sent.id)]}, visitor()).orders
    assert [(order.id, order.status) for order in read] == [(sent.id, "pending")]
    assert run("online_order.order.count_pending", {}).count == 1


def test_saving_it_says_what_changed():
    OutboxEvent.objects.all().delete()
    assert switch(True).pickup_orders is True
    payloads = OutboxEvent.objects.filter(name="online_order.settings.updated").values_list("payload", flat=True)
    assert list(payloads) == [{"fields": ["pickup_orders"]}]


def test_the_door_refuses_sending_while_off_in_the_visitor_s_language(client, noon, dishes):
    week()
    lines = [dish(dishes["cola"])]
    refused = door(client, "online_order.public.send", {"lines": lines, "pickup": DETAILS}, HTTP_ACCEPT_LANGUAGE="es")
    error = refused.json()["error"]
    assert (refused.status_code, error["code"]) == (409, "online_order.pickup_off")
    assert error["message"] == "Este negocio no acepta encargos para recoger ahora."


def test_each_business_keeps_its_own_switch(client, hub_b, dishes):
    switch(True)
    with use_hub(hub_b):
        assert run("online_order.public.menu", {}, ctx_for(None, B, permissions={"online_order.public"})).pickup_off
    theirs = door(client, "online_order.public.menu", {}, host=B_HOST, slug=B.key).json()
    assert theirs["pickup_off"] is True
    assert door(client, "online_order.public.menu", {}).json()["pickup_off"] is False
