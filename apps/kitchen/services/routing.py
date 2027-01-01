"""Routing (KITCHEN-F04): which station cooks a product or a category, one at a time or everything a station receives
at once."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import Conflict, NotFound
from live.operations import operation
from live.outbox import record_event

from apps.inventory.models import Category, Product
from apps.inventory.queries.reads import held
from apps.kitchen import events
from apps.kitchen.models.routing import CategoryRoute, ProductRoute
from apps.kitchen.models.stations import Station
from apps.kitchen.queries.catalog import CATEGORY_NOT_FOUND, PRODUCT_NOT_FOUND, find_category, find_product
from apps.kitchen.queries.scope import find_station
from apps.kitchen.queries.routing import category_routes, product_routes
from apps.kitchen.schemas.routing import RouteOut, RoutingClearIn, RoutingReplaceIn, RoutingSetIn
from apps.kitchen.schemas.stations import StationOut
from apps.kitchen.services.settling import begin
from apps.kitchen.services.stations import locked_station, station_out
from apps.kitchen.services.writes import actor

STATION_INACTIVE = _(
    "That station is switched off: switch it on or choose another one."
)
ROUTE_NOT_FOUND = _("Nothing is routed from that product or category.")
PRODUCT, CATEGORY = "product", "category"


def _held(model, row, missing, code: str):
    """``row`` read again, live and held until this write commits (``held``): Inventory's «Delete» or the
    Hub admin's waits for the write, and one deleted since it was found is not found, as one deleted
    before."""
    live = held(model.objects.filter(pk=row.pk, is_deleted=False))
    if not live:
        raise NotFound(str(missing), code=f"kitchen.{code}_not_found")
    return live[0]


def _target(data) -> tuple[Product | None, Category | None]:
    if data.product_id is not None or data.product:
        return find_product(data.product_id, data.product), None
    return None, find_category(data.category_id, data.category)


def _route_of(product, category):
    """The route of ``product`` or of ``category`` (each a row or its id; or none), locked."""
    routes = (
        ProductRoute.objects.filter(product=product)
        if product
        else CategoryRoute.objects.filter(category=category)
    )
    return routes.select_for_update(of=("self",)).select_related("station").first()


def _route_out(
    product: Product | None, category: Category | None, station: Station
) -> dict:
    target = product or category
    return {
        "kind": "product" if product else "category",
        "target_id": target.id,
        "target_name": target.name,
        "station_id": station.id,
        "station_name": station.name,
    }


def _route_event(ctx: OperationContext, station: Station, product_id, category_id) -> None:
    record_event(
        ctx,
        events.ROUTING_CHANGED,
        {
            "station_id": str(station.id),
            "product_id": str(product_id) if product_id else None,
            "category_id": str(category_id) if category_id else None,
        },
    )


def _route_to(ctx: OperationContext, station: Station, product: Product | None, category: Category | None):
    """``product`` or ``category``, as found, goes to ``station`` from now on, wherever it went before, and both stations
    are told. The route it replaces is locked before its product or category is held: the Hub admin's «Delete» of a
    product or a category takes its route first and the row last, so neither waits for the other in a circle. Gives
    them back held."""
    before = _route_of(product, category)
    who = actor(ctx)
    if product is not None:
        product = _held(Product, product, PRODUCT_NOT_FOUND, "product")
        ProductRoute.objects.update_or_create(product=product, defaults={"station": station, "updated_by": who})
    else:
        category = _held(Category, category, CATEGORY_NOT_FOUND, "category")
        CategoryRoute.objects.update_or_create(category=category, defaults={"station": station, "updated_by": who})
    ids = (product.id if product else None, category.id if category else None)
    _route_event(ctx, station, *ids)
    if before is not None and before.station_id != station.id:
        _route_event(ctx, before.station, *ids)
    return product, category


@operation(
    "kitchen.routing.set",
    kind="command",
    permission="kitchen.manage_station",
    input=RoutingSetIn,
    output=RouteOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "drinks go to the grill station",
                "send the desserts to the pastry station from now on",
            ),
            "es": (
                "que las bebidas vayan a la estación Barra",
                "enruta los postres a la estación Postres",
            ),
        },
        "description": "Send a product or a category of the catalogue to a station («drinks go to the bar»), "
        "replacing where it went before. Only the rounds sent from now on follow it.",
        "risk": "normal",
        "check": ("kitchen.station.get", "kitchen.routing.product", "kitchen.routing.category"),
    },
)
def set_route(ctx: OperationContext, data: RoutingSetIn) -> dict:
    """Sends one product or one category of the catalogue to a station, replacing where it went before.

    Only the rounds sent from then on follow it; a station switched off is refused."""
    # Only the rounds sent from now on follow it: the ones not saved yet are saved first.
    begin(ctx)
    station = find_station(data.station_id, data.station)
    if not station.is_active:
        raise Conflict(str(STATION_INACTIVE), code="kitchen.station_inactive")
    product, category = _route_to(ctx, station, *_target(data))
    return _route_out(product, category, station)


@operation(
    "kitchen.routing.clear",
    kind="command",
    permission="kitchen.manage_station",
    input=RoutingClearIn,
    output=RouteOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "stop sending the coffee to the grill station",
                "remove the routing of the desserts",
                "delete the rule that sends the salads to the cold station",
            ),
            "es": (
                "quita el enrutado de los postres",
                "quita el enrutado del café, que vaya con su familia",
                "borra la regla que manda las ensaladas a la estación de fríos",
            ),
        },
        "description": "Take away where a product or a category goes: from now on it goes by its category, or to no "
        "station.",
        "risk": "normal",
        "check": ("kitchen.routing.product", "kitchen.routing.category"),
    },
)
def clear_route(ctx: OperationContext, data: RoutingClearIn) -> dict:
    """Takes away the station of one product or one category: from then on it goes by its category, or to no station."""
    begin(ctx)
    product, category = _target(data)
    # Locked, not held: taking a route away names nothing, and the Hub admin's «Delete» of its product or
    # category (which takes the route first) waits for it, or took it already and it is not found.
    route = _route_of(product, category)
    if route is None:
        raise NotFound(str(ROUTE_NOT_FOUND), code="kitchen.route_not_found")
    station = route.station
    route.delete()
    _route_event(ctx, station, product.id if product else None, category.id if category else None)
    return _route_out(product, category, station)


def _received(station: Station) -> set[tuple[str, object]]:
    """What goes to ``station`` today, as ``(kind, id)``: a route of something Inventory deleted is left for when it
    comes back."""
    categories = category_routes(station=station).values_list("category_id", flat=True)
    products = product_routes(station=station).values_list("product_id", flat=True)
    return {(CATEGORY, pk) for pk in categories} | {(PRODUCT, pk) for pk in products}


def _found(kind: str, target_id) -> tuple[Product | None, Category | None]:
    if kind == PRODUCT:
        return find_product(target_id, None), None
    return None, find_category(target_id, None)


def _take_away(ctx: OperationContext, station: Station, kind: str, target_id) -> None:
    """``kind`` ``target_id`` stops going to ``station``: its route, locked, unless a write moved it meanwhile."""
    product_id, category_id = (target_id, None) if kind == PRODUCT else (None, target_id)
    route = _route_of(product_id, category_id)
    if route is None or route.station_id != station.id:
        return
    route.delete()
    _route_event(ctx, station, product_id, category_id)


@operation(
    "kitchen.routing.replace",
    kind="command",
    permission="kitchen.manage_station",
    input=RoutingReplaceIn,
    output=StationOut,
    expose_api=True,
    ai={
        "asks": {
            "en": (
                "the grill station gets only the burgers and the fish, nothing else",
                "set everything the bar receives: only drinks and coffees",
            ),
            "es": (
                "la Plancha recibe solo las hamburguesas y los pescados, nada más",
                "que la Barra reciba solo bebidas y cafés",
            ),
        },
        "description": "Set everything a station receives at once («the grill gets only burgers and fish»): exactly the "
        "categories and products listed go to it; what it had and is not listed stops going to it (it goes by its "
        "category, or to no station), and what went to another station moves to it. Say both lists in full, by the "
        "ids Inventory gives them; for a single product or category, route that one alone. Only the rounds sent from "
        "now on follow it. A station switched off takes nothing new.",
        "risk": "normal",
        "check": "kitchen.station.get",
    },
)
def replace_routing(ctx: OperationContext, data: RoutingReplaceIn) -> dict:
    """Sets everything a station receives at once: exactly the categories and products listed go to it.

    What it had and is not listed stops going to it (it goes by its category, or to no station), and what went to
    another station moves to it. Both lists go in full, by the ids Inventory gives them. Only the rounds sent from now
    on follow it. A station switched off takes nothing new."""
    # Only the rounds sent from now on follow it: the ones not saved yet are saved first.
    begin(ctx)
    station = locked_station(data)
    now = _received(station)
    wanted = {(CATEGORY, pk) for pk in data.category_ids} | {(PRODUCT, pk) for pk in data.product_ids}
    added = wanted - now
    if added and not station.is_active:
        raise Conflict(str(STATION_INACTIVE), code="kitchen.station_inactive")
    # In the order of their ids, so two saves at once never wait for each other in a circle.
    for kind, target_id in sorted(added | (now - wanted), key=lambda target: target[1]):
        if (kind, target_id) in added:
            _route_to(ctx, station, *_found(kind, target_id))
        else:
            _take_away(ctx, station, kind, target_id)
    return station_out(station)
