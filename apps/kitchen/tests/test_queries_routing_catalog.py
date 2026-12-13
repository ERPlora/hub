"""What a station's window offers to choose (KITCHEN-F04): every live category and product of Inventory, each with the
station it goes to today, in a single read."""

import itertools

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.errors import PermissionDenied

from apps.inventory.models import Category, Product
from apps.kitchen.models.stations import Station
from base.tenancy.context import current_alias

from .conftest import HUB_DB, ctx_for, make_station, route_category, route_product, run

pytestmark = HUB_DB


def catalogue():
    return run("kitchen.routing.catalog", {})


def test_every_live_category_and_product_says_the_station_it_goes_to_by_name(product, category):
    grill, oven = make_station("Grill"), make_station("Oven", is_active=False)
    burger, cake = product("Burger"), product("cake")
    product("Water")
    drinks, mains = category("Drinks"), category("mains")
    route_product(burger.id, grill)
    route_product(cake.id, oven)
    route_category(drinks.id, grill)
    answer = catalogue()
    assert [(c.id, c.name, c.station_id, c.station_name) for c in answer.categories] == [
        (drinks.id, "Drinks", grill.id, "Grill"),
        (mains.id, "mains", None, None),
    ]
    # An inactive station still holds what is routed to it: the window says where it goes today. A product's name is
    # not unique in Inventory: its SKU tells two apart.
    assert [(p.name, p.sku, p.station_id, p.station_name) for p in answer.products] == [
        ("Burger", "BURGER", grill.id, "Grill"),
        ("cake", "CAKE", oven.id, "Oven"),
        ("Water", "WATER", None, None),
    ]


def test_what_inventory_deleted_is_not_offered_and_a_deleted_station_holds_nothing(product, category):
    gone = make_station("Old grill")
    burger, fries = product("Burger"), product("Fries")
    route_product(burger.id, gone)
    Station.objects.filter(pk=gone.pk).update(is_deleted=True)
    Product.objects.filter(pk=fries.id).update(is_deleted=True)
    Category.objects.filter(pk=category("Old menu").id).update(is_deleted=True)
    answer = catalogue()
    assert [(p.name, p.station_id) for p in answer.products] == [("Burger", None)]
    assert answer.categories == []


def test_the_catalogue_is_read_in_as_many_queries_however_big(product, category):
    grill = make_station("Grill")
    made = itertools.count()

    def queries(size: int) -> int:
        for n in itertools.islice(made, size):
            route_product(product(f"Dish {n}", sku=f"D-{n}").id, grill)
            route_category(category(f"Category {n}").id, grill)
        with CaptureQueriesContext(connections[current_alias()]) as read:
            catalogue()
        return len(read)

    queries(1)  # the business's first read also fills what base keeps per business
    assert queries(5) == queries(1)


def test_only_whoever_runs_the_stations_reads_it():
    with pytest.raises(PermissionDenied):
        run("kitchen.routing.catalog", {}, ctx_for("hub_employee"))
    assert run("kitchen.routing.catalog", {}, ctx_for("hub_manager")).products == []
