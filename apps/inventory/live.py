"""Live queries of the inventory app and the events that re-run them after the COMMIT.

The units never change and the exports are files: they are not followed live.
"""

from live.live_registry import live

from apps.inventory.events import (
    CATEGORY_CREATED,
    CATEGORY_DELETED,
    CATEGORY_REORDERED,
    CATEGORY_UPDATED,
    CONFIG_UPDATED,
    FIGURE_EVENTS,
    PRODUCT_CATEGORIZED,
    PRODUCT_DELETED,
    PRODUCT_EVENTS,
    PRODUCT_RESTORED,
    PRODUCT_UNCATEGORIZED,
    PRODUCT_UPDATED,
    STOCK_CHANGED,
)
from apps.tax.events import CATEGORY_SWITCHED
from base.events import CUSTOM_FIELD_EVENTS

PRODUCT = PRODUCT_EVENTS
LINKS = [PRODUCT_CATEGORIZED, PRODUCT_UNCATEGORIZED]

# The settings decide which articles track stock, which every product list and the panel show. A category Taxes
# switches off or on decides whether a product can be sold.
live("inventory.product.list", on=[*PRODUCT, *LINKS, STOCK_CHANGED, CONFIG_UPDATED, *CATEGORY_SWITCHED])
# A new product changes no existing detail; a deleted one brought back is its own again (INVENTORY-F34).
live(
    "inventory.product.get",
    on=[
        PRODUCT_UPDATED, PRODUCT_DELETED, PRODUCT_RESTORED, *LINKS, STOCK_CHANGED, CONFIG_UPDATED, *CATEGORY_SWITCHED,
        *CUSTOM_FIELD_EVENTS,
    ],  # fmt: skip
)
# The sale catalog carries no stock: a movement does not re-run it.
live("inventory.product.list_for_sale", on=[*PRODUCT, CONFIG_UPDATED, *CATEGORY_SWITCHED])
# The Home's panels follow the same events (apps.py).
live("inventory.product.list_low_stock", on=FIGURE_EVENTS)
# Only active products are mapped; deleting a category unlinks its products (and says so) first.
live(
    "inventory.product_category.list",
    on=[*LINKS, PRODUCT_UPDATED, PRODUCT_DELETED, PRODUCT_RESTORED, CATEGORY_DELETED],
)
# Each category counts its active products.
live(
    "inventory.category.list",
    on=[
        CATEGORY_CREATED,
        CATEGORY_UPDATED,
        CATEGORY_DELETED,
        CATEGORY_REORDERED,
        *LINKS,
        PRODUCT_UPDATED,
        PRODUCT_DELETED,
        PRODUCT_RESTORED,
    ],
)
# A movement shows its product's name and SKU, which it keeps while the product is deleted (INVENTORY-F04).
live("inventory.movement.list", on=[STOCK_CHANGED, PRODUCT_UPDATED])
live("inventory.stock.get_summary", on=FIGURE_EVENTS)
live("inventory.config.get", on=[CONFIG_UPDATED])
