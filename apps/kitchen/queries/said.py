"""What a write of Kitchen takes by the words a person said, found as that write finds it (BASE-F97): the product or the
category of Inventory a route sends to a station or takes away, and the product of each dish of a ticket made by hand.
The assistant's card names what each one finds, and the write checks them with the same read before its card: words
several records fit, or none, draw no card and the model asks which one. No tool and no route: each read takes its data
by the names its writes give them.

A write of Kitchen takes a product or a category with no permission of Inventory, and none of them waits for a
manager's approval: each read asks for the permission of the write that uses it, so whoever may route dishes, or make
a ticket by hand, has its card, even without seeing the kitchen. The product of a route and the one of a dish are found
alike, by two reads because two permissions ask for them."""

from uuid import UUID

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.kitchen.queries.catalog import find_category, find_product
from apps.kitchen.schemas.said import CategorySaidIn, DishesFoundOut, DishesSaidIn, FoundOut, ProductSaidIn

NOTHING_SAID = {"id": None, "name": ""}


def _product(product_id: UUID | None, said: str | None) -> dict:
    if product_id is None and said is None:
        return NOTHING_SAID
    product = find_product(product_id, said)
    return {"id": product.id, "name": product.name}


@operation(
    "kitchen.routing.product",
    kind="query",
    permission="kitchen.manage_station",
    input=ProductSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_routed_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product a route sends to a station or takes away; none said, none (the route is a category's)."""
    return _product(data.product_id, data.product)


@operation(
    "kitchen.routing.category",
    kind="query",
    permission="kitchen.manage_station",
    input=CategorySaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_routed_category(ctx: OperationContext, data: CategorySaidIn) -> dict:
    """The category a route sends to a station or takes away; none said, none (the route is a product's)."""
    if data.category_id is None and data.category is None:
        return NOTHING_SAID
    category = find_category(data.category_id, data.category)
    return {"id": category.id, "name": category.name}


@operation(
    "kitchen.item.product",
    kind="query",
    permission="kitchen.add_ticket",
    input=ProductSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_dish_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product of one dish of a ticket made by hand, as its card names it; none said, none (a dish in the cook's own
    words)."""
    return _product(data.product_id, data.product)


@operation(
    "kitchen.ticket.products",
    kind="query",
    permission="kitchen.add_ticket",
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
