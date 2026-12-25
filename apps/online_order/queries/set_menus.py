"""The set menus the order page offers, at the prices the customer pays, and the tax category a dish's options are
charged at on that page."""

from django.utils.translation import gettext_lazy as _
from live.context import OperationContext
from live.errors import NotFound

from apps.online_order.order_prices import COMBO_PAGE
from base.apps_on import active_apps
from base.catalog_groups import every_row
from base.consumer_prices import Pricer

NOT_ON_MENU = _("This dish is not on the menu.")


def offered_menus(reader: OperationContext, priced: Pricer) -> list[dict]:
    """The menus on sale with their courses, each dish with its allergens, at the prices the customer pays
    (``priced``); none while Menus and combos is off."""
    if "combo" not in active_apps(reader.scope):
        return []
    return [
        {
            "id": combo.id,
            "name": combo.name,
            "price": priced(combo.price, combo.tax_category_key),
            "tax_category_key": combo.tax_category_key,
            "image_url": combo.image_url,
            "courses": [
                {
                    "id": course.id,
                    "name": course.name,
                    "min_choices": course.min_choices,
                    "max_choices": course.max_choices,
                    "allow_repeat": course.allow_repeat,
                    "choices": [
                        {
                            "id": choice.id,
                            "product_id": choice.product_id,
                            "name": choice.product_name,
                            "price_delta": priced(choice.price_delta, combo.tax_category_key),
                            "allergens": choice.allergens,
                        }
                        for choice in course.options
                    ],
                }
                for course in combo.groups
            ],
        }
        for combo in every_row(reader, "combo.combo.for_sale", page_size=COMBO_PAGE)
    ]


def options_category(reader: OperationContext, shown: list, product_id, priced: Pricer) -> str | None:
    """The tax category a dish's options are charged at: the dish's own on the menu, or else that of the first set menu
    on sale that offers it (its options are read even if it is not shown on its own); 404 when neither offers it."""
    dish = next((row for row in shown if row.id == product_id), None)
    if dish is not None:
        return dish.tax_category_key
    for menu in offered_menus(reader, priced):
        if any(choice["product_id"] == product_id for course in menu["courses"] for choice in course["choices"]):
            return menu["tax_category_key"]
    raise NotFound(str(NOT_ON_MENU), code="online_order.not_on_menu")
