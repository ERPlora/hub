"""What the address to order ahead offers (ONLINE_ORDER-F13 and ONLINE_ORDER-F14): pickup, delivery or both.

Without a table's code, the menu says whether pickup and delivery are off. Delivery is off while the business has it
turned off or has no delivery zone; on, the menu gives each zone's postal codes, minimum and charge, so the page can add
the charge and say the minimum before sending, and never a zone's name. The page reads the menu and a dish's options
while either is on, and only the business's name while both are off. A table's page offers neither.
"""

import pytest
from live.errors import Conflict

from base.tests.test_public_door import B_HOST, door

from .conftest import B, HUB_DB, make_delivery_zone, run, visitor

pytestmark = [HUB_DB, pytest.mark.usefixtures("spa_manifest", "hub_a", "hub_b")]


def settings(**switches):
    run("online_order.settings.update", switches)


def ahead_menu():
    return run("online_order.public.menu", {}, visitor())


@pytest.fixture
def zones():
    make_delivery_zone("Old town", "28005")
    make_delivery_zone("Centre", "28002", "28001", min_order=1500, delivery_fee=250)


ZONES = [
    {"postal_codes": ["28001", "28002"], "min_order": 1500, "delivery_fee": 250},
    {"postal_codes": ["28005"], "min_order": 0, "delivery_fee": 0},
]


def test_delivery_alone_opens_the_menu_with_its_zones(dishes, zones):
    settings(delivery_orders=True)
    menu = ahead_menu()
    assert (menu.pickup_off, menu.delivery_off, bool(menu.groups)) == (True, False, True)
    assert [zone.model_dump() for zone in menu.delivery_zones] == ZONES
    options = run("online_order.public.options", {"product_id": str(dishes["croquettes"].id)}, visitor())
    assert options.product_id == dishes["croquettes"].id


def test_delivery_without_zones_offers_nothing(dishes):
    settings(delivery_orders=True)
    menu = ahead_menu()
    assert (menu.pickup_off, menu.delivery_off, menu.groups, menu.delivery_zones) == (True, True, [], [])
    with pytest.raises(Conflict) as refused:
        run("online_order.public.options", {"product_id": str(dishes["croquettes"].id)}, visitor())
    assert refused.value.code == "online_order.pickup_off"


def test_delivery_turned_off_gives_no_zones_beside_pickup(dishes, zones):
    settings(pickup_orders=True)
    menu = ahead_menu()
    assert (menu.pickup_off, menu.delivery_off, bool(menu.groups), menu.delivery_zones) == (False, True, True, [])


def test_both_on(dishes, zones):
    settings(pickup_orders=True, delivery_orders=True)
    menu = ahead_menu()
    assert (menu.pickup_off, menu.delivery_off, len(menu.delivery_zones)) == (False, False, 2)


def test_a_table_s_page_offers_neither(table_code, dishes, zones):
    settings(pickup_orders=True, delivery_orders=True)
    menu = run("online_order.public.menu", {"code": table_code}, visitor())
    assert (menu.pickup_off, menu.delivery_off, menu.delivery_zones, bool(menu.groups)) == (False, False, [], True)


def test_the_door_gives_the_zones_without_their_names_and_only_the_business_s_own(client, hub_b, dishes, zones):
    settings(delivery_orders=True)
    read = door(client, "online_order.public.menu", {}).json()
    assert (read["delivery_off"], read["delivery_zones"]) == (False, ZONES)
    theirs = door(client, "online_order.public.menu", {}, host=B_HOST, slug=B.key).json()
    assert (theirs["delivery_off"], theirs["delivery_zones"]) == (True, [])
