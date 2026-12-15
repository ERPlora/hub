"""The input schemas of the routing: one product or one category goes to one station, or a station receives exactly
the categories and the products listed."""

import uuid

import pytest
from pydantic import ValidationError

from apps.kitchen.schemas.fields import A_CATEGORY, A_PRODUCT, SAY_PRODUCT_OR_CATEGORY
from apps.kitchen.schemas.routing import RoutingCatalogOut, RoutingClearIn, RoutingReplaceIn, RoutingSetIn

from .test_schemas_fields import refuses


def test_a_route_goes_to_one_station_from_one_product_or_one_category():
    product = str(uuid.uuid7())
    data = RoutingSetIn.model_validate(
        {"station": "Grill", "product_id": product}
    )
    assert data.product_id and data.category_id is None
    assert refuses(RoutingSetIn, station="Grill")
    assert refuses(
        RoutingSetIn, station="Grill", product_id=product, category="Mains"
    )
    assert refuses(RoutingSetIn, product_id=product)
    assert refuses(RoutingClearIn)


def test_a_route_with_nothing_said_asks_first_for_what_it_routes():
    with pytest.raises(ValidationError) as refused:
        RoutingSetIn.model_validate({})
    (error,) = refused.value.errors()
    assert error["msg"].endswith(str(SAY_PRODUCT_OR_CATEGORY))


def test_replacing_what_a_station_receives_names_the_station_and_both_lists():
    category = str(uuid.uuid7())
    data = RoutingReplaceIn.model_validate({"station": "Grill", "category_ids": [category], "product_ids": []})
    assert (data.station, [str(i) for i in data.category_ids], data.product_ids) == ("Grill", [category], [])
    assert refuses(RoutingReplaceIn, category_ids=[], product_ids=[])
    # Both lists are said: a list left out would take away everything of its kind.
    assert refuses(RoutingReplaceIn, station="Grill", category_ids=[category])
    assert refuses(RoutingReplaceIn, station="Grill", category_ids=["drinks"], product_ids=[])


def test_the_card_of_a_replaced_routing_names_each_category_and_product_as_inventory_does():
    schema = RoutingReplaceIn.model_json_schema()
    items = {name: schema["properties"][name]["items"] for name in ("category_ids", "product_ids")}
    assert (items["category_ids"]["refers"], items["product_ids"]["refers"]) == (
        A_CATEGORY["refers"],
        A_PRODUCT["refers"],
    )
    assert {schema["properties"][name]["title"] for name in items} == {"Categories it receives", "Single products"}


def test_the_catalogue_says_where_each_category_and_product_goes():
    station = str(uuid.uuid7())
    catalogue = RoutingCatalogOut.model_validate(
        {
            "categories": [{"id": str(uuid.uuid7()), "name": "Drinks", "station_id": station, "station_name": "Bar"}],
            "products": [
                {"id": str(uuid.uuid7()), "name": "Burger", "sku": "BUR", "station_id": None, "station_name": None}
            ],
        }
    )
    assert [(c.name, c.station_name) for c in catalogue.categories] == [("Drinks", "Bar")]
    assert [(p.name, p.sku, p.station_id) for p in catalogue.products] == [("Burger", "BUR", None)]
    assert "sku" not in catalogue.categories[0].model_dump()
