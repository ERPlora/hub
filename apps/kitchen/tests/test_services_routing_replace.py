"""What a station receives, saved from its window (KITCHEN-F04): ``kitchen.routing.replace`` leaves its routing exactly as
the lists it is given, in one transaction. What is not listed stops going to it; what went to another station moves
to it; what stays as it was changes nothing. Inventory is the real app."""

import uuid

import pytest
from live.errors import Conflict, NotFound, PermissionDenied
from live.models import OutboxEvent
from live.operations import atomic

from apps.inventory.models import Product
from apps.kitchen.models.routing import CategoryRoute, ProductRoute
from apps.kitchen.services import routing as writes

from .conftest import HUB_DB, ctx_for, fired_round, make_station, route_category, route_product, run

pytestmark = HUB_DB


def replace(station, categories=(), products=(), ctx=None):
    data = {
        "station_id": str(station.id),
        "category_ids": [str(c.id) for c in categories],
        "product_ids": [str(p.id) for p in products],
    }
    return run("kitchen.routing.replace", data, ctx)


def routed() -> dict:
    """Where each product and category goes now, by its name."""
    return {
        **{route.product.name: route.station.name for route in ProductRoute.objects.select_related("product", "station")},
        **{route.category.name: route.station.name for route in CategoryRoute.objects.select_related("category", "station")},
    }


def changes() -> list[dict]:
    return list(
        OutboxEvent.objects.filter(name="kitchen.routing.changed").order_by("created_at", "id").values_list("payload", flat=True)
    )


def test_a_station_receives_exactly_the_categories_and_products_listed(product, category):
    grill = make_station("Grill")
    drinks, mains = category("Drinks"), category("Mains")
    burger = product("Burger")
    station = replace(grill, [drinks, mains], [burger])
    assert (station.id, station.category_names, station.product_count, station.routes) == (grill.id, ["Drinks", "Mains"], 1, 3)
    assert routed() == {"Drinks": "Grill", "Mains": "Grill", "Burger": "Grill"}
    station = replace(grill, [mains], [])
    assert (station.category_names, station.product_count) == (["Mains"], 0)
    assert routed() == {"Mains": "Grill"}


def test_each_change_is_one_routing_event_and_what_stays_is_none(product, category):
    grill = make_station("Grill")
    drinks, mains = category("Drinks"), category("Mains")
    burger = product("Burger")
    route_category(mains.id, grill)
    route_product(burger.id, grill)
    replace(grill, [mains, drinks], [])
    # In the order of their ids (the Burger was made after the Drinks), the order every save locks them in.
    assert changes() == [
        {"station_id": str(grill.id), "product_id": None, "category_id": str(drinks.id)},
        {"station_id": str(grill.id), "product_id": str(burger.id), "category_id": None},
    ]
    replace(grill, [mains, drinks], [])
    assert len(changes()) == 2


def test_what_went_to_another_station_moves_to_this_one(product, category):
    grill, bar = make_station("Grill"), make_station("Bar")
    drinks = category("Drinks")
    beer = product("Beer")
    route_category(drinks.id, bar)
    route_product(beer.id, bar)
    replace(grill, [drinks], [beer])
    assert routed() == {"Drinks": "Grill", "Beer": "Grill"}
    # The station that loses each one is told too: its «Receives» and its board change.
    assert changes() == [
        {"station_id": str(grill.id), "product_id": None, "category_id": str(drinks.id)},
        {"station_id": str(bar.id), "product_id": None, "category_id": str(drinks.id)},
        {"station_id": str(grill.id), "product_id": str(beer.id), "category_id": None},
        {"station_id": str(bar.id), "product_id": str(beer.id), "category_id": None},
    ]
    [bar_row] = [row for row in run("kitchen.station.list", {}).rows if row.name == "Bar"]
    assert (bar_row.category_names, bar_row.product_count) == ([], 0)


def test_an_inactive_station_takes_nothing_new_but_gives_away_what_it_had(product, category):
    oven = make_station("Oven", is_active=False)
    bread, cake = category("Bread"), product("Cake")
    route_category(bread.id, oven)
    with pytest.raises(Conflict) as refused:
        replace(oven, [bread], [cake])
    assert refused.value.code == "kitchen.station_inactive"
    assert routed() == {"Bread": "Oven"}
    assert replace(oven, [], []).category_names == []
    assert routed() == {}


def test_a_product_or_a_category_not_in_the_catalogue_is_refused_and_nothing_changes(product, category):
    grill = make_station("Grill")
    burger, fries = product("Burger"), product("Fries")
    drinks = category("Drinks")
    route_product(burger.id, grill)
    Product.objects.filter(pk=fries.id).update(is_deleted=True)
    with pytest.raises(NotFound) as gone:
        replace(grill, [drinks], [fries])
    assert gone.value.code == "kitchen.product_not_found"
    data = {"station": "grill", "category_ids": [str(uuid.uuid7())], "product_ids": [str(burger.id)]}
    with pytest.raises(NotFound) as unknown:
        run("kitchen.routing.replace", data)
    assert unknown.value.code == "kitchen.category_not_found"
    assert routed() == {"Burger": "Grill"}
    with pytest.raises(NotFound) as nowhere:
        run("kitchen.routing.replace", {"station": "Pastry", "category_ids": [], "product_ids": []})
    assert nowhere.value.code == "kitchen.station_not_found"


def test_a_route_of_a_product_inventory_deleted_is_left_for_when_it_comes_back(product):
    grill = make_station("Grill")
    burger = product("Burger")
    route_product(burger.id, grill)
    Product.objects.filter(pk=burger.id).update(is_deleted=True)
    assert replace(grill, [], []).product_count == 0
    assert ProductRoute.objects.filter(product_id=burger.id, station=grill).exists()
    assert changes() == []


def test_only_the_rounds_sent_from_now_on_follow_it(product):
    grill = make_station("Grill")
    order, [line] = fired_round(product, "Burger")
    replace(grill, [], [Product.objects.get(pk=line.product_id)])
    [ticket] = run("kitchen.ticket.by_order", {"order_id": str(order.id)}).tickets
    assert [item.station_id for item in ticket.items] == [None]


def test_only_whoever_runs_the_stations_replaces_what_one_receives(category):
    grill = make_station("Grill")
    with pytest.raises(PermissionDenied):
        replace(grill, [category("Drinks")], [], ctx_for("hub_employee"))
    assert replace(grill, [], [], ctx_for("hub_manager")).name == "Grill"


def test_taking_away_leaves_alone_what_went_to_another_station_by_then(product):
    """What the station had is read before each route is locked: one that went to another station meanwhile (the Hub
    admin's own edit of the route) is that station's now, and stays."""
    grill, bar = make_station("Grill"), make_station("Bar")
    burger = product("Burger")
    route_product(burger.id, bar)
    with atomic():
        writes._take_away(ctx_for(), grill, writes.PRODUCT, burger.id)
    assert routed() == {"Burger": "Bar"}
    assert changes() == []


def test_routing_one_product_alone_also_tells_the_station_that_loses_it(product):
    grill, bar = make_station("Grill"), make_station("Bar")
    beer = product("Beer")
    route_product(beer.id, bar)
    run("kitchen.routing.set", {"station_id": str(grill.id), "product_id": str(beer.id)})
    assert [change["station_id"] for change in changes()] == [str(grill.id), str(bar.id)]
    run("kitchen.routing.set", {"station_id": str(grill.id), "product_id": str(beer.id)})
    assert [change["station_id"] for change in changes()][2:] == [str(grill.id)]
