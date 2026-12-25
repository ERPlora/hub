"""Each item of the website's catalog, from a row of its source's sale list: Services' offered services and Inventory's
products on sale, a product with what its price is for, its photo, its description and its allergens' codes. The price
is what the customer pays (``priced``, ``base.consumer_prices``), in the currency's minor unit; the page prints it and
names the allergens in the visitor's language (``render.catalog_view``)."""

from typing import Any

from base.consumer_prices import Pricer

#: How Services' pricing reads on the page.
SERVICE_PRICE_KINDS = {"fixed": "fixed", "from": "from", "hourly": "hourly", "free": "free", "variable": "none"}


def service_item(row: Any, priced: Pricer) -> dict[str, Any]:
    """A row of ``service.service.list_for_sale``: its name, price and duration."""
    kind = SERVICE_PRICE_KINDS.get(row.pricing_type, "none")
    price = priced(row.price, row.tax_category_key)
    return {"name": row.name, "price": price, "price_kind": kind, "minutes": row.duration_minutes}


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
