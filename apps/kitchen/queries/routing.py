"""The routing as it stands today: which station cooks each product and each category."""

from collections.abc import Iterable
from uuid import UUID

from apps.inventory.models import ProductCategory
from apps.kitchen.models.routing import CategoryRoute, ProductRoute
from apps.kitchen.models.stations import Station


def product_routes(**filters):
    """The routes of products still in the catalogue (a product deleted in Inventory no longer counts)."""
    return ProductRoute.objects.filter(product__is_deleted=False, **filters)


def category_routes(**filters):
    """The routes of categories still in the catalogue."""
    return CategoryRoute.objects.filter(category__is_deleted=False, **filters)


def routing(product_ids: Iterable[UUID | None]) -> dict[UUID, Station]:
    """Where each of ``product_ids`` goes today (active stations only; one that goes nowhere is left out): its own
    station, else the one that receives any of its categories, the first by name when several have one."""
    ids = {product_id for product_id in product_ids if product_id}
    live = {"station__is_active": True, "station__is_deleted": False}
    by_category = {route.category_id: route.station for route in category_routes(**live).select_related("station")}
    links = ProductCategory.objects.filter(product_id__in=ids, category_id__in=by_category)
    stations: dict[UUID, Station] = {}
    for link in links.order_by("category__name", "category_id"):
        stations.setdefault(link.product_id, by_category[link.category_id])
    own = product_routes(product_id__in=ids, **live).select_related("station")
    return stations | {route.product_id: route.station for route in own}
