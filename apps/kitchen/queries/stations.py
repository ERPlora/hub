"""The stations and the routing (KITCHEN-F01 to F04): the stations with what each has in progress and what it
receives, one station, the routes and the catalogue a station's window chooses from.
"""

from collections import defaultdict
from uuid import UUID

from django.db.models import Count, Prefetch, Q
from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.inventory.models import Category, Product
from apps.kitchen.models.settings import KitchenSettings
from apps.kitchen.models.stations import Station
from apps.kitchen.queries.reads import COOKING, current_settings
from apps.kitchen.queries.routing import category_routes, product_routes
from apps.kitchen.queries.scope import ALL, find_scope, find_station
from apps.kitchen.queries.state import in_flight_views
from apps.kitchen.schemas.fields import NoIn, StationRefIn
from apps.kitchen.schemas.routing import RoutingCatalogOut, RoutingListIn, RoutingPage
from apps.kitchen.schemas.stations import StationListIn, StationOut, StationPage, StationScopeIn, StationScopeOut
from base.text_search import contains_text


def in_progress_by_station(settings: KitchenSettings) -> dict[UUID | None, int]:
    counts: dict[UUID | None, int] = defaultdict(int)
    for view in in_flight_views(settings):
        if view.status in COOKING:
            for item in view.items:
                if item.to_do:
                    counts[item.station_id] += 1
    return counts


def by_name(names) -> list[str]:
    return sorted(names, key=str.casefold)


def received(station: Station) -> tuple[list[str], int]:
    """The live categories that go to ``station``, by their name, and how many live products."""
    names = category_routes(station=station).values_list("category__name", flat=True)
    return by_name(names), product_routes(station=station).count()


def station_row(station: Station, in_progress: int, category_names: list[str], product_count: int) -> dict:
    return {
        "id": station.id,
        "name": station.name,
        "color": station.color,
        "destination": station.destination,
        "printer_usage": station.printer_usage,
        "printer_name": station.printer_name,
        "sort_order": station.sort_order,
        "is_active": station.is_active,
        "in_progress": in_progress,
        "routes": len(category_names) + product_count,
        "category_names": category_names,
        "product_count": product_count,
    }


@operation(
    "kitchen.station.list",
    kind="query",
    permission="kitchen.view_ticket",
    input=StationListIn,
    output=StationPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "which stations do we have?",
                "list the stations and what goes to each",
            ),
            "es": (
                "¿qué estaciones tenemos?",
                "lista las estaciones y lo que va a cada una",
            ),
        },
        "description": "List the kitchen stations (grill, bar…) with their destination, printer, dishes in "
        "progress and how many products and categories go to them, searching by name."
    },
)
def list_stations(ctx: OperationContext, params: StationListIn) -> dict:
    """Lists the kitchen stations (grill, bar…) with their destination, printer, dishes in progress and what is routed
    to them, searching by name."""
    stations = (
        Station.objects.filter(is_deleted=False)
        .annotate(
            product_count=Count(
                "product_routes",
                filter=Q(product_routes__product__is_deleted=False),
                distinct=True,
            ),
        )
        .prefetch_related(
            Prefetch("category_routes", category_routes().select_related("category"), to_attr="live_categories")
        )
    )
    if params.search:
        stations = stations.filter(contains_text(params.search, "name"))
    if params.is_active is not None:
        stations = stations.filter(is_active=params.is_active)
    counts = in_progress_by_station(current_settings())
    rows = [
        station_row(
            station,
            counts.get(station.id, 0),
            by_name(route.category.name for route in station.live_categories),
            station.product_count,
        )
        for station in stations
    ]
    field_name = params.sort.lstrip("-")
    rows.sort(
        key=lambda row: (row[field_name], row["name"].casefold(), row["id"]),
        reverse=params.sort.startswith("-"),
    )
    return {
        "rows": rows[params.offset : params.offset + params.limit],
        "total": len(rows),
        "limit": params.limit,
        "offset": params.offset,
    }


@operation(
    "kitchen.station.get",
    kind="query",
    permission="kitchen.view_ticket",
    input=StationRefIn,
    output=StationOut,
    ai=INTERNAL,
)
def get_station(ctx: OperationContext, params: StationRefIn) -> dict:
    """Returns one kitchen station by its id or its name, with its destination, printer, dishes in progress and what is
    routed to it."""
    station = find_station(params.station_id, params.station)
    return station_row(station, in_progress_by_station(current_settings()).get(station.id, 0), *received(station))


#: How the board's filter says the dishes with no station and every station.
NO_STATION = _("No station")
ALL_STATIONS = _("All stations")


@operation(
    "kitchen.station.scope",
    kind="query",
    permission="kitchen.view_ticket",
    input=StationScopeIn,
    output=StationScopeOut,
    ai=INTERNAL,
)
def get_station_scope(ctx: OperationContext, params: StationScopeIn) -> dict:
    """The station the dishes of a write are limited to, said in one text (its id, its name or «none»), found as the
    write finds it, for the assistant's card and its check (``schemas.A_SCOPE_SAID``): no tool and no route."""
    scope = find_scope(params.station)
    if scope is ALL:
        return {"id": None, "name": str(ALL_STATIONS)}
    if scope is None:
        return {"id": None, "name": str(NO_STATION)}
    return {"id": scope, "name": find_station(scope, None).name}


#: What each column of the routing sorts by, names in any case; a descending sort reads the ascending one backwards.
ROUTE_ORDER = {
    "kind": ("kind", "target_name"),
    "target_name": ("target_name", "kind"),
    "station_name": ("station_name", "kind", "target_name"),
}


@operation(
    "kitchen.routing.list",
    kind="query",
    permission="kitchen.view_ticket",
    input=RoutingListIn,
    output=RoutingPage,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "where do the drinks go?", "which station gets the desserts?",
                "which products and categories go to each station?",
            ),
            "es": (
                "¿a qué estación van las bebidas?", "enséñame el enrutado de los postres",
                "¿qué productos y categorías van a cada estación?",
            ),
        },
        "description": "Which products and categories go to which station («where do the drinks go»), for every "
        "station or one, searching by the product's or category's name."
    },
)
def list_routing(ctx: OperationContext, params: RoutingListIn) -> dict:
    """Lists which products and categories go to which station, for every station or one, searching by the product's or
    the category's name."""
    scope = find_scope(params.station)
    live = {"station__is_deleted": False}
    rows = [
        {
            "kind": "category",
            "target_id": route.category_id,
            "target_name": route.category.name,
            "station_id": route.station_id,
            "station_name": route.station.name,
        }
        for route in category_routes(**live).select_related(
            "category", "station"
        )
    ] + [
        {
            "kind": "product",
            "target_id": route.product_id,
            "target_name": route.product.name,
            "station_id": route.station_id,
            "station_name": route.station.name,
        }
        for route in product_routes(**live).select_related(
            "product", "station"
        )
    ]
    if scope is not ALL:
        rows = [row for row in rows if row["station_id"] == scope]
    if params.search:
        text = params.search.casefold()
        rows = [row for row in rows if text in row["target_name"].casefold()]
    key = ROUTE_ORDER[params.sort.removeprefix("-")]
    rows.sort(
        key=lambda row: (*(str(row[field]).casefold() for field in key), str(row["target_id"])),
        reverse=params.sort.startswith("-"),
    )
    return {
        "rows": rows[params.offset : params.offset + params.limit],
        "total": len(rows),
        "limit": params.limit,
        "offset": params.offset,
    }


def _entries(rows, stations: dict) -> list[dict]:
    entries = [
        {**row, "station_id": None, "station_name": None}
        | ({"station_id": stations[row["id"]].id, "station_name": stations[row["id"]].name} if row["id"] in stations else {})
        for row in rows
    ]
    return sorted(entries, key=lambda entry: (entry["name"].casefold(), str(entry["id"])))


@operation(
    "kitchen.routing.catalog",
    kind="query",
    permission="kitchen.manage_station",
    input=NoIn,
    output=RoutingCatalogOut,
    expose_api=True,
    ai=INTERNAL,
)
def routing_catalog(ctx: OperationContext, params: NoIn) -> dict:
    """Returns every live category and product of Inventory, A to Z, each with the station it goes to today: what a
    station's routing can choose from."""
    live = {"station__is_deleted": False}
    categories = {route.category_id: route.station for route in category_routes(**live).select_related("station")}
    products = {route.product_id: route.station for route in product_routes(**live).select_related("station")}
    return {
        "categories": _entries(Category.objects.filter(is_deleted=False).values("id", "name"), categories),
        "products": _entries(Product.objects.filter(is_deleted=False).values("id", "name", "sku"), products),
    }
