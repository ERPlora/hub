"""Live queries of the combo app and the events that re-run them after the COMMIT."""

from live.live_registry import live

from apps.combo.events import (
    COMBO_CREATED,
    COMBO_DELETED,
    COMBO_UPDATED,
    GROUP_CREATED,
    GROUP_DELETED,
    GROUP_REORDERED,
    GROUP_UPDATED,
    OPTION_CREATED,
    OPTION_DELETED,
    OPTION_REORDERED,
    OPTION_UPDATED,
    PRODUCT_DELETED,
    PRODUCT_RESTORED,
    PRODUCT_UPDATED,
)
from apps.tax.events import CATEGORY_SWITCHED

MENU = [COMBO_CREATED, COMBO_UPDATED, COMBO_DELETED]
# A menu's tree: its courses and choices, and the product each choice shows (name, price, state). A menu of services,
# or a choice to take away, is charged at a tax category Taxes may switch off or on.
TREE = [
    *MENU,
    GROUP_CREATED,
    GROUP_UPDATED,
    GROUP_DELETED,
    GROUP_REORDERED,
    OPTION_CREATED,
    OPTION_UPDATED,
    OPTION_DELETED,
    OPTION_REORDERED,
    PRODUCT_UPDATED,
    PRODUCT_DELETED,
    PRODUCT_RESTORED,
    *CATEGORY_SWITCHED,
]

# A row of the list counts the courses of its menu.
live("combo.combo.list", on=[*MENU, GROUP_CREATED, GROUP_DELETED])
live("combo.combo.get", on=TREE)
live("combo.combo.for_sale", on=TREE)
