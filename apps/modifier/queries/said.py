"""What a write of Modifiers takes by the words a person said, found as that write finds it (BASE-F97): the group an
option goes in or that is applied, and the product or the category of Inventory a group is applied to. The assistant's
card names what each one finds, and the write checks them with the same read before its card: words several records
fit, or none, draw no card and the model asks which one. No tool and no route: each read takes its data by the names
its writes give them.

A write of Modifiers takes a product or a category with no permission of Inventory, and none of them waits for a
manager's approval: whoever is shown its card may change modifiers, and whoever sees them already sees the names of
what each group applies to (``modifier.link.list``)."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.inventory.queries.reads import find_category, find_product
from apps.modifier.queries.reads import find_group
from apps.modifier.schemas.said import CategorySaidIn, FoundOut, GroupSaidIn, ProductSaidIn

NOTHING_SAID = {"id": None, "name": ""}


def _found(record) -> dict:
    return {"id": record.id, "name": record.name}


@operation(
    "modifier.group.find",
    kind="query",
    permission="modifier.view",
    input=GroupSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_group(ctx: OperationContext, data: GroupSaidIn) -> dict:
    """The group an option goes in, or that is applied to a product or a category."""
    return _found(find_group(data.group_id, data.group))


@operation(
    "modifier.link.product",
    kind="query",
    permission="modifier.view",
    input=ProductSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product a group is applied to, one Inventory has not deleted; none said, none (it goes on a category)."""
    if data.product_id is None and data.product is None:
        return NOTHING_SAID
    return _found(find_product(data.product_id, data.product))


@operation(
    "modifier.link.category",
    kind="query",
    permission="modifier.view",
    input=CategorySaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_category(ctx: OperationContext, data: CategorySaidIn) -> dict:
    """The category a group is applied to, one Inventory has not deleted; none said, none (it goes on a product)."""
    if data.category_id is None and data.category is None:
        return NOTHING_SAID
    return _found(find_category(data.category_id, data.category))
