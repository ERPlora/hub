"""What a station's window offers to choose (KITCHEN-F04): every live category and product of Inventory, each with the
station it goes to today, in a single read."""

import itertools

import pytest
from django.db import connections
from django.test.utils import CaptureQueriesContext
from live.context import system_context
from live.errors import NotFound, PermissionDenied

from apps.inventory.models import Category, Product
from apps.kitchen.models.stations import Station
from base.tenancy.context import current_alias, use_hub

from .conftest import HUB_DB, B, ctx_for, make_station, route_category, route_product, run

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


def test_another_business_offers_and_takes_only_its_own_catalogue(product, category, hub_b):
    grill = make_station("Grill")
    category("Drinks")
    product("Burger")
    in_b = system_context(B)
    with use_hub(hub_b):
        theirs = run("inventory.category.create", {"name": "Only B"}, in_b)
        dish = {"name": "Only B dish", "sku": "ONLY-B", "price": 100, "tax_category_key": "restaurant.food"}
        run("inventory.product.create", dish, in_b)
        offered = run("kitchen.routing.catalog", {}, ctx_for(scope=B))
        assert ([c.name for c in offered.categories], [p.name for p in offered.products]) == (["Only B"], ["Only B dish"])
    answer = catalogue()
    assert ([c.name for c in answer.categories], [p.name for p in answer.products]) == (["Drinks"], ["Burger"])
    data = {"station_id": str(grill.id), "category_ids": [str(theirs.id)], "product_ids": []}
    with pytest.raises(NotFound) as refused:
        run("kitchen.routing.replace", data)
    assert refused.value.code == "kitchen.category_not_found"
