"""The catalog a business shows its customers (``read_catalog``), for its website and for what WhatsApp answers them:
Inventory's products on sale (with their photo, description and allergens; only those it shows on the website) or
Services' offered services, read by their operations' names with a context that may read them, only while that app is on
in the hub (``base.apps_on.active_apps``); an app that is off or not there leaves the catalog empty, never an error. The
price of each item is what the customer pays (``base.consumer_prices``), in the currency's minor unit; ``price_label``
says it.
"""

from collections.abc import Collection
from dataclasses import replace
from functools import partial
from typing import Any, Protocol
from uuid import UUID

from django.utils.translation import gettext, pgettext
from live.context import OperationContext, Scope
from live.operations import get

from base.apps_on import active_apps
from base.business import money_text, per_unit_price
from base.catalog_groups import Group, every_row, in_order, product_categories, product_groups
from base.consumer_prices import Pricer, consumer_prices

#: What a service costs and lasts booked with no professional chosen, as the booking page tells it.
BOOKED_TERMS = "appointment.service.terms"
#: Each source (its app's label) and what the delegated context may read of it.
SOURCES = {
    "service": frozenset({"service.view_service", "service.view_category"}),
    "inventory": frozenset({"inventory.view_product", "inventory.view_category"}),
}


class Section(Protocol):
    """What of the catalog is shown: its source (an app's label), only these categories of it (none: every one) and
    whether with prices."""

    source: str | None
    category_ids: Collection[UUID]
    show_prices: bool


def read_catalog(ctx: OperationContext, section: Section) -> dict[str, Any]:
    """The snapshot of ``section``'s source: ``{source, show_prices, groups: [{name, items}]}``, at the prices the
    customer pays.

    Read by the source's operations with ``ctx`` allowed to read it (and nothing else); empty when the section has
    no source or the source's app is not on in the hub.
    """
    snapshot: dict[str, Any] = {"source": section.source, "show_prices": section.show_prices, "groups": []}
    if section.source is None or not source_on(ctx.scope, section.source):
        return snapshot
    reader = replace(ctx, permissions=ctx.permissions | SOURCES[section.source])
    wanted = _still_there(reader, section)
    priced = consumer_prices(reader)
    groups = _service_groups(reader, priced) if section.source == "service" else _product_groups(reader, priced)
    snapshot["groups"] = [
        {"name": name, "items": items}
        for category_id, name, items in groups
        if items and (not wanted or category_id in wanted)
    ]
    return snapshot


def source_on(scope: Scope, source: str) -> bool:
    """Whether the catalog's ``source`` (an app's label) is on in ``scope``'s hub, as the public pages ask."""
    return source in active_apps(scope)


def _still_there(ctx: OperationContext, section: Section) -> set[str]:
    """The chosen categories that still exist in the source: a deleted one no longer counts, so when none is left the
    catalog shows every category, as the editor then says."""
    chosen = {str(category_id) for category_id in section.category_ids}
    if not chosen:
        return chosen
    return chosen & {str(row.id) for row in source_categories(ctx, section.source)}


def source_categories(ctx: OperationContext, source: str) -> list[Any]:
    """The categories of the catalog's ``source`` (Services' or Inventory's), in their order."""
    return _service_categories(ctx) if source == "service" else product_categories(ctx)


def _service_categories(ctx: OperationContext) -> list[Any]:
    return list(every_row(ctx, "service.category.list", sort="sort_order"))


def _service_groups(ctx: OperationContext, priced: Pricer) -> list[Group]:
    """Services' offered services by category, in the categories' order; those without one last."""
    order = {str(row.id): position for position, row in enumerate(_service_categories(ctx))}
    booked = _booked_terms(ctx)
    grouped: dict[str, tuple[str, list[dict]]] = {}
    for row in every_row(ctx, "service.service.list_for_sale"):
        category_id = str(row.category_id) if row.category_id else ""
        item = service_item(row, priced, booked.get(row.id))
        grouped.setdefault(category_id, (row.category_name or "", []))[1].append(item)
    return in_order(grouped, order)


def _booked_terms(ctx: OperationContext) -> dict[Any, Any]:
    """Each service's price and length booked with no professional chosen, by its id, while Appointments is on (who
    does a service is its rule); none without it, and the services show as their records keep them."""
    if "appointment" not in active_apps(ctx.scope):
        return {}
    reader = replace(ctx, permissions=ctx.permissions | {get(BOOKED_TERMS).permission})
    return {row.id: row for row in every_row(reader, BOOKED_TERMS)}


def _product_groups(ctx: OperationContext, priced: Pricer) -> list[Group]:
    """Inventory's products on sale that it shows on the website, by category in their order; without one, last."""
    products = every_row(ctx, "inventory.product.list_for_sale", show_on_website=True)
    return product_groups(ctx, products, partial(product_item, priced=priced))


# Each item


#: How Services' pricing reads on the page.
SERVICE_PRICE_KINDS = {"fixed": "fixed", "from": "from", "hourly": "hourly", "free": "free", "variable": "none"}


def service_item(row: Any, priced: Pricer, booked: Any = None) -> dict[str, Any]:
    """A row of ``service.service.list_for_sale``: its name, price and duration; those it is booked at with no
    professional chosen, when Appointments tells them (``booked``, a row of ``appointment.service.terms``)."""
    terms = booked or row
    kind = SERVICE_PRICE_KINDS.get(terms.pricing_type, "none")
    price = priced(terms.price, row.tax_category_key)
    return {"name": row.name, "price": price, "price_kind": kind, "minutes": terms.duration_minutes}


def product_item(row: Any, priced: Pricer) -> dict[str, Any]:
    """A row of ``inventory.product.list_for_sale``: its name, price and what the price is for (a kilo, 100 g, a unit),
    description, photo and allergens. The quantity goes as text: the published copy is JSON."""
    return {
        "name": row.name,
        "price": priced(row.price, row.tax_category_key),
        "price_kind": "fixed" if row.price else "none",
        "minutes": None,
        "description": row.description,
        "image_url": row.image_url,
        "allergens": list(row.allergens),
        "price_quantity": f"{row.price_quantity.normalize():f}",
        "pricing_unit": row.pricing_unit,
    }


def price_label(item: dict, currency: str) -> str:
    """How the page prints an item's price in ``currency``: «€15.00», «€32.00 / kg», «From €40.00», «€20.00 / hour»,
    «Free» or nothing. The price is in the currency's minor unit (as Sales reads it): 1500 is €15.00, ¥1,500 or
    1.500 KWD. A copy published before products said what their price is for prices them by the unit."""
    kind, price = item.get("price_kind", "none"), item.get("price")
    if kind == "free":
        return pgettext("website price", "Free")
    if kind == "none" or price is None:
        return ""
    amount = money_text(price, currency)
    if kind == "from":
        return gettext("From %(price)s") % {"price": amount}
    if kind == "hourly":
        return gettext("%(price)s / hour") % {"price": amount}
    return per_unit_price(amount, item.get("price_quantity", 1), item.get("pricing_unit", ""))
