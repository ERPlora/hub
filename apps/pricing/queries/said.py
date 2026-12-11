"""What a write of Price lists takes by the words a person said, found as that write finds it (BASE-F97): the list a
price goes in, the price a removal takes, and the product, the service, the category and the customer group a price or
a rule is for. The assistant's card names what each one finds, and the write checks them with the same read before its
card: words several records fit, or none, draw no card and the model asks which one. No tool and no route: each read
takes its data by the names its writes give them.

A write of Price lists takes another app's record with no permission of that app but Services' (it reads a service
through Services as the person, ``call_service``), and none of them waits for a manager's approval: whoever is shown
its card may change prices, and whoever sees prices already sees the names of what lists and rules point at."""

from live.context import OperationContext
from live.operations import INTERNAL, operation

from apps.customer.queries.reads import find_group
from apps.inventory.queries.reads import find_category, find_product
from apps.pricing.queries.other_apps import call_service
from apps.pricing.queries.reads import find_item, find_list
from apps.pricing.queries.rows import item_detail
from apps.pricing.schemas.prices import PriceItemDetailOut, PriceItemRefIn
from apps.pricing.schemas.said import (
    CategorySaidIn,
    FoundOut,
    GroupSaidIn,
    ListSaidIn,
    ProductSaidIn,
    ServiceSaidIn,
)

NOTHING_SAID = {"id": None, "name": ""}


def _found(record) -> dict:
    return {"id": record.id, "name": record.name}


@operation(
    "pricing.price_list.find",
    kind="query",
    permission="pricing.view",
    input=ListSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_list(ctx: OperationContext, data: ListSaidIn) -> dict:
    """The list a price goes in."""
    return _found(find_list(data.price_list_id, data.price_list))


@operation(
    "pricing.price_item.find",
    kind="query",
    permission="pricing.view",
    input=PriceItemRefIn,
    output=PriceItemDetailOut,
    ai=INTERNAL,
)
def find_said_item(ctx: OperationContext, data: PriceItemRefIn) -> dict:
    """The price a removal takes: by its id, or by its list, its article and its from quantity."""
    return item_detail(find_item(data), ctx.language)


@operation(
    "pricing.catalog.product",
    kind="query",
    permission="pricing.view",
    input=ProductSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_product(ctx: OperationContext, data: ProductSaidIn) -> dict:
    """The product a price or a rule is for, one Inventory has not deleted; none said, none."""
    if data.product_id is None and data.product is None:
        return NOTHING_SAID
    return _found(find_product(data.product_id, data.product))


@operation(
    "pricing.catalog.service",
    kind="query",
    permission="pricing.view",
    input=ServiceSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_service(ctx: OperationContext, data: ServiceSaidIn) -> dict:
    """The service a price or a rule is for, through Services' own read as the person; none said, none."""
    if data.service_id is None and data.service is None:
        return NOTHING_SAID
    return _found(call_service(ctx, data.service_id, data.service))


@operation(
    "pricing.catalog.category",
    kind="query",
    permission="pricing.view",
    input=CategorySaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_category(ctx: OperationContext, data: CategorySaidIn) -> dict:
    """The category a rule is for, one Inventory has not deleted; none said, none."""
    if data.category_id is None and data.category is None:
        return NOTHING_SAID
    return _found(find_category(data.category_id, data.category))


@operation(
    "pricing.catalog.group",
    kind="query",
    permission="pricing.view",
    input=GroupSaidIn,
    output=FoundOut,
    ai=INTERNAL,
)
def find_said_group(ctx: OperationContext, data: GroupSaidIn) -> dict:
    """The customer group whose members get a list or a rule; none said, none (it is for nobody's group)."""
    if data.customer_group_id is None and data.customer_group is None:
        return NOTHING_SAID
    return _found(find_group(data.customer_group_id, data.customer_group))
