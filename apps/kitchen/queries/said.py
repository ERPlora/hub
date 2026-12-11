"""What a write of Kitchen takes by the words a person said, found as that write finds it (BASE-F97): the product or the
category of Inventory a route sends to a station or takes away, and the products of the dishes of a ticket made by hand.
The assistant's card names what each one finds, and the write checks them with the same read before its card: words
several records fit, or none, draw no card and the model asks which one. No tool and no route: each read takes its data
by the names its writes give them.

A write of Kitchen takes a product or a category with no permission of Inventory, and none of them waits for a
manager's approval: whoever is shown its card may route dishes or make a ticket by hand, and whoever sees the kitchen
already sees the names of the products and categories it routes (``kitchen.routing.list``)."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.kitchen.queries.catalog import find_category, find_product
from apps.kitchen.schemas.said import CategorySaidIn, DishesFoundOut, DishesSaidIn, FoundOut, ProductSaidIn

NOTHING_SAID = {"id": None, "name": ""}


@operation(
    "kitchen.product.find",
    kind="query",
    permission="kitchen.view_ticket",
    input=ProductSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product a route sends to a station or takes away, or of one dish; none said, none (the route is a
    category's)."""
    if data.product_id is None and data.product is None:
        return NOTHING_SAID
    product = find_product(data.product_id, data.product)
    return {"id": product.id, "name": product.name}


@operation(
    "kitchen.category.find",
    kind="query",
    permission="kitchen.view_ticket",
    input=CategorySaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_category(ctx: OperationContext, data: CategorySaidIn) -> dict:
    """The category a route sends to a station or takes away; none said, none (the route is a product's)."""
    if data.category_id is None and data.category is None:
        return NOTHING_SAID
    category = find_category(data.category_id, data.category)
    return {"id": category.id, "name": category.name}


@operation(
    "kitchen.product.find_all",
    kind="query",
    permission="kitchen.view_ticket",
    input=DishesSaidIn,
    output=DishesFoundOut,
    ai=INTERNAL,
)
def find_dish_products(ctx: OperationContext, data: DishesSaidIn) -> dict:
    """The products of the dishes of a ticket made by hand, as the write checks them all before its card; a dish in
    the cook's own words names none."""
    products = [
        find_product(dish.product_id, dish.product) for dish in data.items if dish.product_id or dish.product
    ]
    return {"ids": [product.id for product in products], "names": [product.name for product in products]}
