"""A product put in or taken out of a category (INVENTORY-F08)."""

from live.confirm import Confirm
from live.context import OperationContext
from live.operations import operation

from apps.inventory import events
from apps.inventory.models import ProductCategory
from apps.inventory.queries.reads import find_category, find_product
from apps.inventory.schemas.product_categories import ProductCategoryIn, ProductCategoryLinkOut
from apps.inventory.services.writes import _record_link


@operation(
    "inventory.product_category.add",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="inventory.change_product",
    input=ProductCategoryIn,
    output=ProductCategoryLinkOut,
    expose_api=True,
    confirm=Confirm(check=("inventory.product.check", "inventory.category.check")),
)
def add_product_category(ctx: OperationContext, data: ProductCategoryIn) -> dict:
    """Puts a product in a category so that the till groups it there; the product by its id, SKU or name and the
    category by its id, name or slug.

    A link that is already there changes nothing (changed is false).
    """
    product = find_product(data.product_id, data.product, lock=True)
    category = find_category(data.category_id, data.category, hold=True)
    _, created = ProductCategory.objects.get_or_create(product=product, category=category)
    if created:
        _record_link(ctx, events.PRODUCT_CATEGORIZED, product.id, category.id)
    return {"product_id": product.id, "category_id": category.id, "changed": created}


@operation(
    "inventory.product_category.remove",
    kind="command",
    repeatable=True,  # Only its database: a cut before the COMMIT runs it again (live.database_cut, BASE-F111).
    permission="inventory.change_product",
    input=ProductCategoryIn,
    output=ProductCategoryLinkOut,
    expose_api=True,
    confirm=Confirm(check=("inventory.product.check", "inventory.category.check")),
)
def remove_product_category(ctx: OperationContext, data: ProductCategoryIn) -> dict:
    """Takes a product out of a category, the product by its id, SKU or name and the category by its id, name or slug;
    both stay as they are.

    A link that is not there changes nothing (changed is false).
    """
    product = find_product(data.product_id, data.product, lock=True)
    category = find_category(data.category_id, data.category)
    removed, _ = ProductCategory.objects.filter(product=product, category=category).delete()
    if removed:
        _record_link(ctx, events.PRODUCT_UNCATEGORIZED, product.id, category.id)
    return {"product_id": product.id, "category_id": category.id, "changed": bool(removed)}
