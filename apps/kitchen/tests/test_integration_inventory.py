"""Kitchen with the real Inventory (a ``requires``): its products and categories decide the station of a
dish (KITCHEN-F04), by their own operations, never by hand.

Cases from the old module's tests: stations.hub (routing by product, then by category), the routing panel
(products and categories by name), the dropdowns of the routing (Inventory's lists).
"""

import pytest
from live.context import system_context

from .conftest import A, HUB_DB, add_line, fire, open_check, run

pytestmark = HUB_DB


def inventory(name: str, data: dict):
    return run(name, data, system_context(A))


@pytest.fixture
def bar(category):
    """The station «Bar», on paper only through the bar printer, which receives the category «Drinks»."""
    drinks = category("Drinks")
    run("kitchen.station.create", {"name": "Bar", "destination": "printer", "printer_usage": "bar"})
    run("kitchen.routing.set", {"station": "Bar", "category": "Drinks"})
    return drinks


def sent(product):
    """The only dish of a check with one ``product``, as the kitchen keeps it once the round is sent."""
    order = open_check("Table 4")
    add_line(order.id, product)
    [item] = run("kitchen.ticket.send", {"order_id": str(order.id)}).items
    return item


@pytest.mark.parametrize("other", ["Appetizers", "Snacks"])
def test_a_product_in_two_categories_goes_to_the_station_of_the_one_that_has_it(
    clock, printers, product, category, bar, other
):
    """Whatever the name of its other category, before or after «Drinks»: its sheet comes out at the bar's printer."""
    from apps.printing.models import PrintJob

    beer = product("Beer", category_ids=[str(bar.id), str(category(other).id)])

    assert sent(beer).station_name == "Bar"
    [sheet] = PrintJob.objects.filter(document_type="kitchen_order")
    assert (sheet.usage, [item["name"] for item in sheet.document["items"]]) == ("bar", ["Beer"])


def test_the_board_shows_a_round_not_saved_yet_at_the_station_of_any_of_its_categories(clock, product, category, bar):
    beer = product("Beer", category_ids=[str(bar.id), str(category("Appetizers").id)])
    order = open_check("Table 4")
    add_line(order.id, beer)
    fire(order.id)

    [ticket] = run("kitchen.ticket.board", {}).cooking
    assert (ticket.saved, ticket.items[0].station_name) == (False, "Bar")


def test_with_several_categories_at_a_station_the_first_by_name_wins(clock, product, category, bar):
    wines = category("Wines")
    run("kitchen.station.create", {"name": "Cellar"})
    run("kitchen.routing.set", {"station": "Cellar", "category": "Wines"})
    rioja = product("Rioja", category_ids=[str(wines.id), str(bar.id)])

    assert sent(rioja).station_name == "Bar"


def test_a_category_whose_station_is_switched_off_leaves_the_dish_to_the_next_one(clock, product, category, bar):
    appetizers = category("Appetizers")
    run("kitchen.station.create", {"name": "Cold"})
    run("kitchen.routing.set", {"station": "Cold", "category": "Appetizers"})
    run("kitchen.station.update", {"station": "Cold", "is_active": False})
    beer = product("Beer", category_ids=[str(bar.id), str(appetizers.id)])

    assert sent(beer).station_name == "Bar"


def test_a_product_deleted_while_on_a_check_still_goes_to_the_station_of_its_category(clock, product, bar):
    beer = product("Beer", category_ids=[str(bar.id)])
    order = open_check("Table 4")
    add_line(order.id, beer)
    inventory("inventory.product.delete", {"id": str(beer.id)})

    [item] = run("kitchen.ticket.send", {"order_id": str(order.id)}).items
    assert item.station_name == "Bar"


def test_a_ticket_by_hand_goes_to_the_station_of_any_category_of_its_product(clock, product, category, bar):
    product("Beer", category_ids=[str(bar.id), str(category("Appetizers").id)])

    [item] = run("kitchen.ticket.create", {"items": [{"product": "Beer", "quantity": "1"}]}).items
    assert item.station_name == "Bar"


def test_a_products_own_route_wins_over_its_category(clock, product, category):
    drinks = category("Drinks")
    run("kitchen.station.create", {"name": "Bar"})
    run("kitchen.station.create", {"name": "Grill"})
    run("kitchen.routing.set", {"station": "Bar", "category": "Drinks"})
    sangria = product("Hot sangria", category_ids=[str(drinks.id)])
    run("kitchen.routing.set", {"station": "Grill", "product": "hot sangria"})
    order = open_check("Table 4")
    add_line(order.id, sangria)
    fire(order.id)
    assert run("kitchen.ticket.board", {}).cooking[0].items[0].station_name == "Grill"


def test_the_routing_reads_inventorys_names_as_they_are_now(product, category):
    burger = product("Burger")
    run("kitchen.station.create", {"name": "Grill"})
    run("kitchen.routing.set", {"station": "Grill", "product_id": str(burger.id)})
    inventory(
        "inventory.product.update",
        {"id": str(burger.id), "name": "Smash burger"},
    )
    assert [row.target_name for row in run("kitchen.routing.list", {}).rows] == [
        "Smash burger"
    ]


def test_a_product_deleted_in_inventory_leaves_the_routing_and_frees_its_station(
    product,
):
    burger = product("Burger")
    run("kitchen.station.create", {"name": "Grill"})
    run("kitchen.routing.set", {"station": "Grill", "product": "Burger"})
    inventory("inventory.product.delete", {"id": str(burger.id)})
    assert run("kitchen.routing.list", {}).rows == []
    [station] = run("kitchen.station.list", {}).rows
    assert station.routes == 0
    assert run("kitchen.station.delete", {"station": "Grill"}).id == station.id


def test_a_ticket_by_hand_takes_the_catalogue_product_its_price_and_its_station(
    clock, product, category
):
    desserts = category("Desserts")
    run("kitchen.station.create", {"name": "Pastry"})
    run("kitchen.routing.set", {"station": "Pastry", "category": "Desserts"})
    product("Cheesecake", price=550, category_ids=[str(desserts.id)])
    ticket = run(
        "kitchen.ticket.create", {"items": [{"product": "cheese", "quantity": "2"}]}
    )
    [item] = ticket.items
    assert (item.name, item.station_name, ticket.total) == (
        "Cheesecake",
        "Pastry",
        1100,
    )


def test_a_category_deleted_in_inventory_is_no_longer_named_for_routing(category):
    drinks = category("Drinks")
    run("kitchen.station.create", {"name": "Bar"})
    inventory("inventory.category.delete", {"id": str(drinks.id)})
    from live.errors import NotFound

    with pytest.raises(NotFound) as refused:
        run("kitchen.routing.set", {"station": "Bar", "category": "Drinks"})
    assert refused.value.code == "kitchen.category_not_found"
