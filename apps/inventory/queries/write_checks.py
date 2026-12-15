"""What a write of Inventory names, read before the assistant's card of the write (BASE-F97): the product of a count, a
write-off or a category link, the category of that link, and every product of a reception, each as the write finds it.
A product or a category the business does not have, or a name several fit, is refused at once and the person never sees
a card for it: the model hears which one, and looks it up or asks."""

from uuid import UUID

from live.context import OperationContext
from live.errors import InvalidPayload, NotFound
from live.operations import INTERNAL, operation

from apps.inventory.queries.categories import category_of
from apps.inventory.queries.products import product_of
from apps.inventory.queries.reads import PRODUCT_NOT_FOUND, find_product
from apps.inventory.schemas.categories import CategoryOut
from apps.inventory.schemas.fields import CategoryRefIn, ProductRefIn, _ProductLineRef
from apps.inventory.schemas.product_categories import CategoryLinkRefIn
from apps.inventory.schemas.products import ProductOut, ProductsOut
from apps.inventory.schemas.stock import ReceiveIn, ReceiveLineIn
from base.permissions import require_any

# Each check asks for what the writes it serves ask for, never for seeing the products: moving stock (a count, a
# write-off, a reception) or changing products (putting one in a category or taking it out).
MOVE_STOCK = "inventory.adjust_stock"
CHANGE_PRODUCTS = "inventory.change_product"


def line_product_unknown(field: str) -> InvalidPayload:
    """A line of a reception whose product the business does not have: a 422 on that line's field."""
    message = str(PRODUCT_NOT_FOUND)
    return InvalidPayload(message, code="invalid_field", fields={field: message})


def line_products(items: list[ReceiveLineIn]) -> list[tuple[int, str, UUID, ReceiveLineIn]]:
    """Each line of a reception with the field that names its product and that product's id, all of them or none."""
    named = []
    for index, line in enumerate(items):
        field = f"items.{index}.product_id" if line.product_id is not None else f"items.{index}.product"
        try:
            named.append((index, field, find_product(line.product_id, line.product).id, line))
        except NotFound as exc:
            raise line_product_unknown(field) from exc
    return named


def _product(ctx: OperationContext, product_id: UUID | None, said: str | None) -> dict:
    return product_of(ProductRefIn(id=product_id, product=said), ctx.scope)


@operation(
    "inventory.product.check",
    kind="query",
    permission=None,  # MOVE_STOCK or CHANGE_PRODUCTS, checked below
    input=_ProductLineRef,
    output=ProductOut,
    ai=INTERNAL,
)
def check_product(ctx: OperationContext, data: _ProductLineRef) -> dict:
    """The product a count, a write-off or a category link names."""
    require_any(ctx, (MOVE_STOCK, CHANGE_PRODUCTS))
    return _product(ctx, data.product_id, data.product)


@operation(
    "inventory.product.bulk_check",
    kind="query",
    permission=MOVE_STOCK,
    input=ReceiveIn,
    output=ProductsOut,
    ai=INTERNAL,
)
def check_products(ctx: OperationContext, data: ReceiveIn) -> dict:
    """The products a reception names, once every line names one the business has."""
    named = dict.fromkeys(product_id for _, _, product_id, _ in line_products(data.items))
    return {"rows": [_product(ctx, product_id, None) for product_id in named]}


@operation(
    "inventory.category.check",
    kind="query",
    permission=CHANGE_PRODUCTS,
    input=CategoryLinkRefIn,
    output=CategoryOut,
    ai=INTERNAL,
)
def check_category(ctx: OperationContext, data: CategoryLinkRefIn) -> dict:
    """The category a write puts a product in or takes it out of."""
    return category_of(CategoryRefIn(id=data.category_id, category=data.category))
